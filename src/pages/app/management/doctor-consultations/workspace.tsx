import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import i18n from "@/lib/i18n"
import {
  Clock,
  FileText,
  History,
  Info,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Salad,
  ShieldAlert,
} from "lucide-react"

import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/stores/auth-store"
import { consultationApi } from "@/services"
import type {
  ConsultationMessageItem,
  ConsultationSessionItem,
  DoctorConsultationDetailResponse,
  DoctorConsultationSessionResponse,
  SendConsultationMessagePayload,
} from "@/types/consultation"

import { formatDate } from "@/pages/app/general/consultations/components/shared"
import { ChatMessageList } from "@/pages/app/general/consultations/components/chat/chat-message-list"
import { ChatComposer } from "@/pages/app/general/consultations/components/chat/chat-composer"
import { VoiceCallButton } from "@/components/consultation-call/voice-call-button"
import { SessionContinuationBanner } from "@/pages/app/general/consultations/components/chat/session-continuation-banner"
import { useConsultationSocket } from "@/pages/app/general/consultations/hooks/use-consultation-socket"
import { DoctorScopedRecordsTab } from "@/pages/app/general/consultations/components/doctor-scoped-records-tab"
import { DoctorFinalSummaryTab } from "@/pages/app/general/consultations/components/doctor-final-summary-tab"
import { DoctorContinuityTab } from "@/pages/app/general/consultations/components/doctor-continuity-tab"
import { DoctorDietPrescriptionTab } from "@/pages/app/general/consultations/components/doctor-diet-prescription-tab"
import { DoctorSessionDetailDialog } from "@/pages/app/general/consultations/components/doctor-session-detail-dialog"
import { getSessionStatusBadge } from "./components/session-status-badge"

const CHAT_PAGE_SIZE = 50

const READ_ONLY_REASON_KEYS: Record<string, string> = {
  COMPLETED: "doctorConsultations.workspace.readOnly.completed",
  CANCELLED: "doctorConsultations.workspace.readOnly.cancelled",
  SCHEDULED: "doctorConsultations.workspace.readOnly.scheduled",
}

function makeClientMessageId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `client-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readError(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || fallback
}

function buildMessagePayload(content: string, fileUrl: string): SendConsultationMessagePayload {
  if (fileUrl) {
    return {
      type: fileUrl.match(/\.(png|jpe?g|webp|gif)(\?|$)/i) ? "IMAGE" : "FILE",
      content: content || undefined,
      attachmentUrl: fileUrl,
      attachmentName: fileUrl.split("/").pop()?.split("?")[0] || "attachment",
      clientMessageId: makeClientMessageId(),
    }
  }
  return {
    type: "TEXT",
    content,
    clientMessageId: makeClientMessageId(),
  }
}

function appendUniqueMessage(
  current: ConsultationMessageItem[],
  message: ConsultationMessageItem
): ConsultationMessageItem[] {
  return current.some((item) => item.id === message.id) ? current : [...current, message]
}

function mergeOlderMessages(
  prev: ConsultationMessageItem[],
  incoming: ConsultationMessageItem[]
): ConsultationMessageItem[] {
  const newItems = incoming.filter((msg) => !prev.some((p) => p.id === msg.id))
  return [...prev, ...newItems]
}

function sortMessagesChronologically(
  messages: ConsultationMessageItem[]
): ConsultationMessageItem[] {
  return [...messages].sort(
    (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
  )
}

function deriveSessionPresentation(
  session: DoctorConsultationSessionResponse,
  t: TFunction<"management">
) {
  const member = session.member
  const memberId = member?.userId || session.memberId
  const memberDisplayName =
    member?.displayName ||
    session.memberDisplayName ||
    t("doctorConsultations.workspace.patientFallback", { id: memberId || session.id })
  const readOnlyReasonKey = READ_ONLY_REASON_KEYS[session.status]
  const readOnlyMode = Boolean(readOnlyReasonKey)

  return {
    member,
    memberId,
    memberDisplayName,
    readOnlyMode,
    readOnlyReason: readOnlyReasonKey ? t(readOnlyReasonKey) : undefined,
    canSend: session.status === "ACTIVE" && !readOnlyMode,
  }
}

function useDoctorSessionDetail(sessionId: string | undefined) {
  const { toast } = useToast()
  const [detail, setDetail] = useState<DoctorConsultationDetailResponse | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)

  useEffect(() => {
    if (!sessionId) return
    let mounted = true
    setInitialLoading(true)
    consultationApi
      .getDoctorSessionDetail(sessionId)
      .then((res) => {
        if (mounted) setDetail(res.data)
      })
      .catch((error) => {
        if (mounted) {
          toast({
            variant: "destructive",
            description: readError(
              error,
              i18n.t("management:doctorConsultations.workspace.toast.loadDetailError")
            ),
          })
        }
      })
      .finally(() => {
        if (mounted) setInitialLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [sessionId, toast])

  const refreshDetail = useCallback(async () => {
    if (!sessionId) return
    try {
      const res = await consultationApi.getDoctorSessionDetail(sessionId)
      setDetail(res.data)
    } catch {
      // ignore or silently fail on background refresh
    }
  }, [sessionId])

  return { detail, initialLoading, refreshDetail }
}

function useDoctorWorkspaceChat(
  sessionId: string | undefined,
  sessionStatus: string | undefined
) {
  const { t } = useTranslation("management")
  const { toast } = useToast()

  const [messages, setMessages] = useState<ConsultationMessageItem[]>([])
  const [messageDraft, setMessageDraft] = useState("")
  const [attachmentUrl, setAttachmentUrl] = useState("")
  const [chatLoading, setChatLoading] = useState(false)
  const [loadingMoreMessages, setLoadingMoreMessages] = useState(false)
  const [hasMoreMessages, setHasMoreMessages] = useState(false)

  useEffect(() => {
    if (!sessionId) return
    let mounted = true
    consultationApi
      .listMessages(sessionId, { page: 1, size: CHAT_PAGE_SIZE })
      .then((res) => {
        if (!mounted) return
        const list = res.data.content || []
        setMessages(list)
        setHasMoreMessages(list.length === CHAT_PAGE_SIZE)
      })
      .catch((error) => {
        if (!mounted) return
        toast({
          variant: "destructive",
          description: readError(
            error,
            i18n.t("management:doctorConsultations.workspace.toast.loadMessagesError")
          ),
        })
        setMessages([])
      })

    return () => {
      mounted = false
    }
  }, [sessionId, toast])

  const sortedMessages = useMemo(() => sortMessagesChronologically(messages), [messages])

  const handleIncomingMessage = useCallback((message: ConsultationMessageItem) => {
    setMessages((current) => appendUniqueMessage(current, message))
  }, [])

  useConsultationSocket(sessionId || null, handleIncomingMessage)

  const lastMarkedMessageIdRef = useRef<string | number | null>(null)
  useEffect(() => {
    if (!sessionId || sessionStatus !== "ACTIVE") return
    const lastMessage = sortedMessages.at(-1)
    if (lastMessage?.id && lastMarkedMessageIdRef.current !== lastMessage.id) {
      lastMarkedMessageIdRef.current = lastMessage.id
      void consultationApi.markRead(sessionId, lastMessage.id).catch(() => undefined)
    }
  }, [sessionId, sessionStatus, sortedMessages])

  const handleLoadMoreMessages = useCallback(async () => {
    const oldestMessageId = sortedMessages[0]?.id
    if (!sessionId || loadingMoreMessages || !hasMoreMessages || !oldestMessageId) return

    setLoadingMoreMessages(true)
    try {
      const response = await consultationApi.listMessagesBefore(sessionId, oldestMessageId, {
        page: 1,
        size: CHAT_PAGE_SIZE,
      })
      if (response.data.content.length > 0) {
        setMessages((prev) => mergeOlderMessages(prev, response.data.content))
      }
      setHasMoreMessages(response.data.content.length === CHAT_PAGE_SIZE)
    } catch (error) {
      toast({
        variant: "destructive",
        description: readError(
          error,
          i18n.t("management:doctorConsultations.workspace.toast.loadOlderMessagesError")
        ),
      })
    } finally {
      setLoadingMoreMessages(false)
    }
  }, [sessionId, loadingMoreMessages, hasMoreMessages, sortedMessages, toast])

  const handleSendMessage = useCallback(
    async (event?: FormEvent<HTMLFormElement>, contentOverride?: string) => {
      event?.preventDefault()
      if (!sessionId || sessionStatus !== "ACTIVE") return false

      const content = (contentOverride !== undefined ? contentOverride : messageDraft).trim()
      const fileUrl = attachmentUrl.trim()
      if (!content && !fileUrl) return false

      setChatLoading(true)
      try {
        const response = await consultationApi.sendMessage(
          sessionId,
          buildMessagePayload(content, fileUrl)
        )
        handleIncomingMessage(response.data)
        setMessageDraft("")
        setAttachmentUrl("")
        return true
      } catch (error) {
        toast({
          variant: "destructive",
          description: readError(error, t("doctorConsultations.workspace.toast.sendMessageError")),
        })
        return false
      } finally {
        setChatLoading(false)
      }
    },
    [sessionId, sessionStatus, messageDraft, attachmentUrl, handleIncomingMessage, toast, t]
  )

  return {
    sortedMessages,
    handleIncomingMessage,
    messageDraft,
    attachmentUrl,
    chatLoading,
    loadingMoreMessages,
    hasMoreMessages,
    setMessageDraft,
    handleLoadMoreMessages,
    handleSendMessage,
  }
}

function WorkspaceLoadingView() {
  const { t } = useTranslation("management")

  return (
    <Page fill bleed>
      <PageBody className="items-center justify-center text-center gap-3 p-6">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
        <p className="text-sm font-semibold text-slate-600">
          {t("doctorConsultations.workspace.loading")}
        </p>
      </PageBody>
    </Page>
  )
}

function WorkspaceNotFoundView({ onBackToList }: { onBackToList: () => void }) {
  const { t } = useTranslation("management")

  return (
    <Page fill bleed>
      <PageBody className="items-center justify-center text-center gap-4 p-6">
        <ShieldAlert className="h-12 w-12 text-danger-500" />
        <h2 className="text-lg font-bold text-slate-800">
          {t("doctorConsultations.workspace.notFound.title")}
        </h2>
        <p className="text-xs text-slate-500 max-w-md">
          {t("doctorConsultations.workspace.notFound.description")}
        </p>
        <Button onClick={onBackToList} className="rounded-xl">
          {t("doctorConsultations.workspace.notFound.backToList")}
        </Button>
      </PageBody>
    </Page>
  )
}

function WorkspaceHeader({
  session,
  memberDisplayName,
  memberId,
  canCall,
  onOpenSummaryTab,
  onOpenDetailDialog,
}: {
  session: DoctorConsultationSessionResponse
  memberDisplayName: string
  memberId: string | number | null | undefined
  canCall: boolean
  onOpenSummaryTab: () => void
  onOpenDetailDialog: () => void
}) {
  const { t } = useTranslation("management")
  const member = session.member
  const hasContactInfo = Boolean(member?.phone || member?.email)

  return (
    <PageHeader
      compact
      className="px-4 sm:px-6 py-3 border-b border-border bg-background"
      breadcrumbs={[
        {
          label: t("doctorConsultations.workspace.breadcrumb"),
          to: "/app/management/doctor/consultations",
        },
        { label: memberDisplayName },
      ]}
      icon={
        <span className="flex h-5 w-5 items-center justify-center text-sm font-black leading-none">
          {memberDisplayName.charAt(0).toUpperCase()}
        </span>
      }
      title={memberDisplayName}
      description={
        hasContactInfo ? (
          <div className="flex flex-wrap items-center gap-3">
            {member?.phone && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                <Phone className="w-3 h-3 text-slate-400" />
                {member.phone}
              </span>
            )}
            {member?.email && (
              <span className="inline-flex items-center gap-1 text-[11px]">
                <Mail className="w-3 h-3 text-slate-400" />
                {member.email}
              </span>
            )}
          </div>
        ) : undefined
      }
      meta={
        <>
          {memberId && (
            <Badge
              variant="outline"
              className="font-mono text-[11px] px-1.5 py-0 border-slate-200 text-slate-500"
            >
              {t("doctorConsultations.workspace.memberIdBadge", { id: memberId })}
            </Badge>
          )}
          {getSessionStatusBadge(session.status, session.meaningfulCareOccurred)}
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary-600 bg-primary-50 px-2 py-0.5 rounded-md">
            {session.packageNameSnapshot || t("doctorConsultations.workspace.defaultPackage")}
          </span>
        </>
      }
      actions={
        <>
          {session.status === "ACTIVE" && session.endsAt && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-success-50 border border-success-200 text-success-800 text-xs font-bold shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-success-600 animate-pulse" />
              <span>
                {t("doctorConsultations.workspace.endsAt", { date: formatDate(session.endsAt) })}
              </span>
            </div>
          )}

          {session.status === "COMPLETED" && session.summaryClosureStatus === "SUMMARY_PENDING" && (
            <Button
              size="sm"
              onClick={onOpenSummaryTab}
              className="h-9 px-3 rounded-xl bg-warning-500 hover:bg-warning-600 text-white font-extrabold text-xs shadow-xs cursor-pointer animate-pulse"
            >
              <FileText className="w-4 h-4 mr-1.5" />
              {t("doctorConsultations.workspace.createSummary")}
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={onOpenDetailDialog}
            className="h-9 px-3 rounded-xl border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
          >
            <Info className="w-4 h-4 text-slate-500" />
            <span>{t("doctorConsultations.workspace.scheduleAndDetails")}</span>
          </Button>
          {session.status === "ACTIVE" && <VoiceCallButton sessionId={session.id} disabled={!canCall} />}
        </>
      }
    />
  )
}

const TAB_TRIGGER_CLASS =
  "text-xs font-bold rounded-lg px-3 data-[state=active]:bg-white data-[state=active]:text-primary-700 data-[state=active]:shadow-xs flex items-center gap-1.5"

function WorkspaceTabNavigation({
  activeTab,
  session,
  onTabChange,
}: {
  activeTab: string
  session: DoctorConsultationSessionResponse
  onTabChange: (tab: string) => void
}) {
  const { t } = useTranslation("management")

  return (
    <div className="shrink-0 overflow-x-auto border-b border-slate-100 px-4 sm:px-6 py-2">
      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        <TabsList className="h-9 bg-slate-100/80 p-0.5 rounded-xl gap-1">
          <TabsTrigger value="chat" className={TAB_TRIGGER_CLASS}>
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{t("doctorConsultations.workspace.tabs.chat")}</span>
            {session.status === "ACTIVE" && (
              <span className="w-2 h-2 rounded-full bg-success-500 animate-ping" />
            )}
          </TabsTrigger>

          <TabsTrigger value="records" className={TAB_TRIGGER_CLASS}>
            <FileText className="w-3.5 h-3.5" />
            <span>{t("doctorConsultations.workspace.tabs.records")}</span>
            {session.unresolvedAttentionCount > 0 && (
              <Badge className="h-4 px-1.5 rounded-full bg-danger-500 text-white font-black text-[10px]">
                {session.unresolvedAttentionCount}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="summary" className={TAB_TRIGGER_CLASS}>
            <FileText className="w-3.5 h-3.5" />
            <span>{t("doctorConsultations.workspace.tabs.summary")}</span>
            {session.summaryClosureStatus === "SUMMARY_PENDING" && (
              <Badge className="h-4 px-1.5 rounded-full bg-warning-500 text-white font-black text-[10px]">
                {t("doctorConsultations.workspace.tabs.summaryNeeded")}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="continuity" className={TAB_TRIGGER_CLASS}>
            <History className="w-3.5 h-3.5" />
            <span>{t("doctorConsultations.workspace.tabs.continuity")}</span>
          </TabsTrigger>

          <TabsTrigger value="nutrition" className={TAB_TRIGGER_CLASS}>
            <Salad className="w-3.5 h-3.5" />
            <span>{t("doctorConsultations.workspace.tabs.nutrition")}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}

function WorkspaceTabContent({
  activeTab,
  session,
  currentUserId,
  readOnlyMode,
  readOnlyReason,
  canSend,
  chat,
  onRefreshDetail,
}: {
  activeTab: string
  session: DoctorConsultationSessionResponse
  currentUserId: string | number | undefined
  readOnlyMode: boolean
  readOnlyReason: string | undefined
  canSend: boolean
  chat: ReturnType<typeof useDoctorWorkspaceChat>
  onRefreshDetail: () => Promise<void>
}) {
  if (activeTab === "chat") {
    return (
      <div className="h-full flex flex-col bg-white">
        <SessionContinuationBanner
          session={session as unknown as ConsultationSessionItem}
          isDoctor={true}
          isMember={false}
          onSessionRefreshed={onRefreshDetail}
        />
        <ChatMessageList
          messages={chat.sortedMessages}
          loadingMoreMessages={chat.loadingMoreMessages}
          hasMoreMessages={chat.hasMoreMessages}
          currentUserId={currentUserId}
          isDoctor={true}
          isMember={false}
          onLoadMore={chat.handleLoadMoreMessages}
        />
        <ChatComposer
          key={session.id}
          sessionId={session.id}
          onFileSent={chat.handleIncomingMessage}
          messageDraft={chat.messageDraft}
          attachmentUrl={chat.attachmentUrl}
          canSend={canSend}
          loading={chat.chatLoading}
          readOnlyMode={readOnlyMode}
          readOnlyReason={readOnlyReason}
          onMessageChange={chat.setMessageDraft}
          onSubmit={chat.handleSendMessage}
        />
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-4 bg-slate-50/70">
      {activeTab === "records" && <DoctorScopedRecordsTab sessionId={session.id} />}
      {activeTab === "summary" && (
        <DoctorFinalSummaryTab
          sessionId={session.id}
          sessionStatus={session.status}
          meaningfulCareOccurred={session.meaningfulCareOccurred}
          flowType={session.flowType}
          summaryDueAt={session.summaryDueAt}
          summaryClosureStatus={session.summaryClosureStatus}
          onFinalized={onRefreshDetail}
        />
      )}
      {activeTab === "continuity" && <DoctorContinuityTab sessionId={session.id} />}
      {activeTab === "nutrition" && (
        <DoctorDietPrescriptionTab
          sessionId={session.id}
          readOnly={session.status !== "ACTIVE" && session.status !== "SCHEDULED"}
        />
      )}
    </div>
  )
}

export default function DoctorSessionWorkspacePage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation("management")
  const [searchParams, setSearchParams] = useSearchParams()
  const userSession = useAuthStore((state) => state.userSession)
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false)

  const activeTab = searchParams.get("tab") || "chat"
  const setActiveTab = (tab: string) => setSearchParams({ tab })

  const { detail, initialLoading, refreshDetail } = useDoctorSessionDetail(sessionId)
  const session = detail?.session
  const chat = useDoctorWorkspaceChat(sessionId, session?.status)

  if (initialLoading && !detail) {
    return <WorkspaceLoadingView />
  }

  if (!session) {
    return <WorkspaceNotFoundView onBackToList={() => navigate("/app/management/doctor/consultations")} />
  }

  const presentation = deriveSessionPresentation(session, t)

  return (
    <Page fill bleed>
      <WorkspaceHeader
        session={session}
        memberDisplayName={presentation.memberDisplayName}
        memberId={presentation.memberId}
        canCall={presentation.canSend}
        onOpenSummaryTab={() => setActiveTab("summary")}
        onOpenDetailDialog={() => setIsDetailDialogOpen(true)}
      />

      <PageBody className="gap-0 overflow-hidden bg-white">
        <WorkspaceTabNavigation
          activeTab={activeTab}
          session={session}
          onTabChange={setActiveTab}
        />

        <div className="flex-1 min-h-0 overflow-hidden relative">
          <WorkspaceTabContent
            activeTab={activeTab}
            session={session}
            currentUserId={userSession?.userId}
            readOnlyMode={presentation.readOnlyMode}
            readOnlyReason={presentation.readOnlyReason}
            canSend={presentation.canSend}
            chat={chat}
            onRefreshDetail={refreshDetail}
          />
        </div>
      </PageBody>

      {isDetailDialogOpen && (
        <DoctorSessionDetailDialog
          sessionId={session.id}
          open={isDetailDialogOpen}
          onOpenChange={setIsDetailDialogOpen}
          onSessionRefreshed={refreshDetail}
        />
      )}
    </Page>
  )
}
