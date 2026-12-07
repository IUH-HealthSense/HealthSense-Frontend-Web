import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import {
  Activity,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck,
  FileText,
  Loader2,
  MessagesSquare,
  RefreshCw,
  Share2,
  ShieldAlert,
  Stethoscope,
  User,
} from "lucide-react"

import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/stores/auth-store"
import { consultationApi } from "@/services"
import type {
  ConsultationFinalSummaryResponse,
  ConsultationMessageItem,
  ConsultationSessionItem,
  SendConsultationMessagePayload,
} from "@/types/consultation"

import { formatDate, statusBadge } from "@/pages/app/general/consultations/components/shared"
import { ChatMessageList } from "@/pages/app/general/consultations/components/chat/chat-message-list"
import { ChatComposer } from "@/pages/app/general/consultations/components/chat/chat-composer"
import { VoiceCallButton } from "@/components/consultation-call/voice-call-button"
import { SessionContinuationBanner } from "@/pages/app/general/consultations/components/chat/session-continuation-banner"
import { useConsultationSocket } from "@/pages/app/general/consultations/hooks/use-consultation-socket"
import { ShareHealthRecordDialog } from "@/pages/app/general/consultations/components/share-health-record-dialog"
import { RenewalDialog } from "@/pages/app/general/consultations/components/renewal-dialog"

const CHAT_PAGE_SIZE = 50

function makeClientMessageId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `client-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function readError(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || fallback
}

function checkOutsideSupportHours(session: ConsultationSessionItem | null): boolean {
  if (!session || session.status !== "ACTIVE") return false
  const jsonStr = (session as ConsultationSessionItem & { supportScheduleSnapshotJson?: string }).supportScheduleSnapshotJson
  if (!jsonStr) return false

  try {
    const schedule = JSON.parse(jsonStr) as { weekly?: Array<{ dayOfWeek?: string; start: string; end: string }> }
    if (!schedule.weekly || !Array.isArray(schedule.weekly) || schedule.weekly.length === 0) return false

    const now = new Date()
    const days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"]
    const currentDay = days[now.getDay()]
    const currentTimeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`
    const todaySlots = schedule.weekly.filter((s) => s.dayOfWeek === currentDay)
    if (todaySlots.length === 0) return true

    return !todaySlots.some((slot) => currentTimeStr >= slot.start && currentTimeStr <= slot.end)
  } catch {
    return false
  }
}

function isSummaryNotFinalizedError(err: unknown): boolean {
  const apiErr = err as { response?: { status?: number; data?: { code?: number | string; message?: string } } }
  const status = apiErr?.response?.status
  const code = apiErr?.response?.data?.code
  const msg = String(apiErr?.response?.data?.message || "").toLowerCase()
  return (
    status === 404 ||
    code === 3000 ||
    code === "3000" ||
    code === "ENTITY_NOT_FOUND" ||
    msg.includes("has not been finalized")
  )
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

function resolveDoctorName(session: ConsultationSessionItem | null, t: TFunction<"consultation">): string {
  const named = session as (ConsultationSessionItem & { doctorName?: string }) | null
  if (session?.doctorDisplayName) return session.doctorDisplayName
  if (named?.doctorName) return named.doctorName
  return session?.doctorId ? t("workspace.doctorFallback", { id: session.doctorId }) : t("workspace.doctorInCharge")
}

function resolveReadOnlyInfo(
  session: ConsultationSessionItem | null,
  isOutsideSupportHours: boolean,
  t: TFunction<"consultation">
) {
  const isCompleted = session?.status === "COMPLETED"
  const isCancelled = session?.status === "CANCELLED"
  const isScheduled = session?.status === "SCHEDULED"
  const readOnlyMode = isCompleted || isCancelled || isOutsideSupportHours || isScheduled

  let readOnlyReason: string | undefined
  if (isCompleted) readOnlyReason = t("workspace.readOnly.completed")
  else if (isCancelled) readOnlyReason = t("workspace.readOnly.cancelled")
  else if (isOutsideSupportHours) readOnlyReason = t("workspace.readOnly.outsideHours")
  else if (isScheduled) readOnlyReason = t("workspace.readOnly.notStarted")

  return { isCompleted, readOnlyMode, readOnlyReason }
}

function useWorkspaceChat(
  sessionId: string | undefined,
  sessionStatus: ConsultationSessionItem["status"] | undefined
) {
  const { toast } = useToast()
  const { t } = useTranslation("consultation")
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
        toast({ variant: "destructive", description: readError(error, t("workspace.toasts.loadHistoryFailed")) })
        setMessages([])
      })
    return () => {
      mounted = false
    }
  }, [sessionId, toast, t])

  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()),
    [messages]
  )

  const handleIncomingMessage = useCallback((message: ConsultationMessageItem) => {
    setMessages((current) => (current.some((item) => item.id === message.id) ? current : [...current, message]))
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
      const incoming = response.data.content
      if (incoming.length > 0) {
        setMessages((prev) => [...prev, ...incoming.filter((msg) => !prev.some((p) => p.id === msg.id))])
      }
      setHasMoreMessages(incoming.length === CHAT_PAGE_SIZE)
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("workspace.toasts.loadOlderFailed")) })
    } finally {
      setLoadingMoreMessages(false)
    }
  }, [sessionId, loadingMoreMessages, hasMoreMessages, sortedMessages, toast, t])

  const handleSendMessage = useCallback(
    async (event?: FormEvent<HTMLFormElement>, contentOverride?: string) => {
      if (event) event.preventDefault()
      if (!sessionId || sessionStatus !== "ACTIVE") return false

      const content = (contentOverride !== undefined ? contentOverride : messageDraft).trim()
      const fileUrl = attachmentUrl.trim()
      if (!content && !fileUrl) return false

      setChatLoading(true)
      try {
        const response = await consultationApi.sendMessage(sessionId, buildMessagePayload(content, fileUrl))
        handleIncomingMessage(response.data)
        setMessageDraft("")
        setAttachmentUrl("")
        return true
      } catch (error) {
        toast({ variant: "destructive", description: readError(error, t("workspace.toasts.sendFailed")) })
        return false
      } finally {
        setChatLoading(false)
      }
    },
    [sessionId, sessionStatus, messageDraft, attachmentUrl, handleIncomingMessage, toast, t]
  )

  return {
    messagesCount: messages.length,
    handleIncomingMessage,
    sortedMessages,
    messageDraft,
    setMessageDraft,
    attachmentUrl,
    chatLoading,
    loadingMoreMessages,
    hasMoreMessages,
    handleLoadMoreMessages,
    handleSendMessage,
  }
}

function WorkspaceSummaryTab({
  loading,
  summary,
}: {
  loading: boolean
  summary: ConsultationFinalSummaryResponse | null
}) {
  const { t } = useTranslation("consultation")

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 w-full">
      {loading ? (
        <div className="space-y-4 py-8">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : !summary || summary.status !== "FINALIZED" ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Activity className="h-12 w-12 text-muted-foreground/40 mb-3" />
            <h3 className="text-base font-semibold text-foreground">{t("workspace.summary.pendingTitle")}</h3>
            <p className="text-sm text-muted-foreground mt-1.5 max-w-md">{t("workspace.summary.pendingDescription")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-xl border border-success-200 bg-success-50 p-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-success-600 shrink-0" />
              <div>
                <p className="font-semibold text-success-900">{t("workspace.summary.finalizedTitle")}</p>
                <p className="text-xs text-success-700">
                  {t("workspace.summary.finalizedAt", { date: formatDate(summary.finalizedAt) })}
                </p>
              </div>
            </div>
            <Badge className="bg-success-600 hover:bg-success-700 text-white">{t("workspace.summary.finalizedBadge")}</Badge>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                {t("workspace.summary.clinicalTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg bg-muted/40 p-4 text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                {summary.summary || <span className="text-muted-foreground italic">{t("workspace.summary.noSummary")}</span>}
              </div>

              {summary.observations && (
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold text-muted-foreground">{t("workspace.summary.observations")}</h4>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{summary.observations}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {summary.recommendations && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  {t("workspace.summary.recommendationsTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg bg-primary-50/50 border border-primary-100 p-4 text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                  {summary.recommendations}
                </div>
              </CardContent>
            </Card>
          )}

          {summary.followUpRecommendation && (
            <div className="flex items-center gap-2 p-3.5 rounded-lg border border-warning-200 bg-warning-50 text-warning-900 text-sm">
              <Calendar className="h-4 w-4 text-warning-600 shrink-0" />
              <span>
                <strong>{t("workspace.summary.followUp")}</strong> {summary.followUpRecommendation}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function WorkspaceRecordsTab({
  session,
  onOpenShare,
}: {
  session: ConsultationSessionItem
  onOpenShare: () => void
}) {
  const { t } = useTranslation("consultation")
  const isActive = session.status === "ACTIVE"

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 w-full space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-foreground">{t("workspace.records.title")}</h3>
          <p className="text-sm text-muted-foreground">{t("workspace.records.description")}</p>
        </div>
        {isActive && (
          <Button size="sm" onClick={onOpenShare} className="gap-1.5 shadow-sm">
            <Share2 className="h-3.5 w-3.5" />
            <span>{t("workspace.records.shareMore")}</span>
          </Button>
        )}
      </div>

      {session.healthRecordId ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <CardTitle className="text-base">{t("workspace.records.recordTitle", { id: session.healthRecordId })}</CardTitle>
              </div>
              <Badge className="bg-success-500/10 text-success-700 border-success-200">{t("workspace.records.sharedBadge")}</Badge>
            </div>
            <CardDescription>{t("workspace.records.recordDescription")}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Activity className="h-10 w-10 text-muted-foreground/40 mb-2" />
            <p className="text-sm font-medium text-foreground">{t("workspace.records.emptyTitle")}</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">{t("workspace.records.emptyDescription")}</p>
            {isActive && (
              <Button variant="outline" size="sm" className="mt-4 gap-1.5" onClick={onOpenShare}>
                <Share2 className="h-3.5 w-3.5" />
                {t("workspace.records.shareNow")}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function WorkspaceHeaderActions({
  session,
  activeTab,
  canCall,
  onOpenRenewal,
  onOpenShare,
  onOpenSummary,
}: {
  session: ConsultationSessionItem
  activeTab: string
  canCall: boolean
  onOpenRenewal: () => void
  onOpenShare: () => void
  onOpenSummary: () => void
}) {
  const { t } = useTranslation("consultation")
  const isActive = session.status === "ACTIVE"

  return (
    <>
      {isActive && session.flowType !== "QUEUE_DISPATCH_V1" && (
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 text-primary border-primary/30 hover:bg-primary/5"
          onClick={onOpenRenewal}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{t("workspace.actions.renew")}</span>
        </Button>
      )}

      {isActive && (
        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={onOpenShare}>
          <Share2 className="h-3.5 w-3.5" />
          <span>{t("workspace.actions.shareRecord")}</span>
        </Button>
      )}

      {session.status !== "SCHEDULED" && (
        <Button
          variant={activeTab === "summary" ? "default" : "outline"}
          size="sm"
          className="h-8 gap-1.5"
          onClick={onOpenSummary}
        >
          <FileCheck className="h-3.5 w-3.5" />
          <span>{t("workspace.actions.medicalSummary")}</span>
        </Button>
      )}
      {isActive && <VoiceCallButton sessionId={session.id} disabled={!canCall} />}
    </>
  )
}

function WorkspaceTabBar({
  activeTab,
  messagesCount,
  isCompleted,
  onTabChange,
}: {
  activeTab: string
  messagesCount: number
  isCompleted: boolean
  onTabChange: (tab: string) => void
}) {
  const { t } = useTranslation("consultation")
  return (
    <div className="border-b border-border bg-background px-4 sm:px-6 py-2 shrink-0 flex items-center justify-between overflow-x-auto">
      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        <TabsList className="h-9 bg-muted/60 p-1 rounded-xl">
          <TabsTrigger value="chat" className="rounded-lg text-xs font-semibold gap-1.5 px-3">
            <MessagesSquare className="w-3.5 h-3.5" />
            <span>{t("workspace.tabs.chat")}</span>
            {messagesCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-primary/15 text-primary font-bold">
                {messagesCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="summary" className="rounded-lg text-xs font-semibold gap-1.5 px-3">
            <FileText className="w-3.5 h-3.5" />
            <span>{t("workspace.tabs.summary")}</span>
            {isCompleted && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-success-500/15 text-success-700 font-bold">
                {t("workspace.tabs.completedBadge")}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="records" className="rounded-lg text-xs font-semibold gap-1.5 px-3">
            <Activity className="w-3.5 h-3.5" />
            <span>{t("workspace.tabs.records")}</span>
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}

function WorkspaceFallbackView({
  loading,
  sessionId,
  breadcrumbs,
  onBack,
}: {
  loading: boolean
  sessionId?: string
  breadcrumbs: { label: string; to?: string }[]
  onBack: () => void
}) {
  const { t } = useTranslation("consultation")
  return (
    <Page fill bleed>
      <PageHeader
        compact
        className="px-4 sm:px-6 py-3 border-b border-border bg-background"
        breadcrumbs={breadcrumbs}
        icon={<Stethoscope className="w-5 h-5" />}
        title={t("workspace.sessionTitle", { id: sessionId ?? "" })}
      />
      <PageBody className="items-center justify-center text-center gap-3 p-6">
        {loading ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">{t("workspace.loading")}</p>
          </>
        ) : (
          <div className="flex max-w-lg flex-col items-center gap-4">
            <ShieldAlert className="h-10 w-10 text-danger-500" />
            <h2 className="text-2xl font-bold text-foreground">{t("workspace.notFound.title")}</h2>
            <p className="text-sm text-muted-foreground">{t("workspace.notFound.description", { id: sessionId ?? "" })}</p>
            <Button onClick={onBack}>
              <ArrowLeft className="mr-2 h-4 w-4" /> {t("workspace.notFound.back")}
            </Button>
          </div>
        )}
      </PageBody>
    </Page>
  )
}

export default function MemberSessionWorkspacePage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { toast } = useToast()
  const { t } = useTranslation("consultation")
  const userSession = useAuthStore((state) => state.userSession)

  const activeTab = searchParams.get("tab") || "chat"
  const setActiveTab = (tab: string) => setSearchParams({ tab })

  const [session, setSession] = useState<ConsultationSessionItem | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)
  const [isShareRecordOpen, setIsShareRecordOpen] = useState(false)
  const [isRenewalOpen, setIsRenewalOpen] = useState(false)
  const [summary, setSummary] = useState<ConsultationFinalSummaryResponse | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)

  useEffect(() => {
    if (!sessionId) return
    let mounted = true
    setInitialLoading(true)
    consultationApi
      .getSession(sessionId)
      .then((res) => {
        if (mounted) setSession(res.data)
      })
      .catch((error) => {
        if (mounted) {
          toast({ variant: "destructive", description: readError(error, t("workspace.toasts.loadSessionFailed")) })
        }
      })
      .finally(() => {
        if (mounted) setInitialLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [sessionId, toast, t])

  const refreshSession = useCallback(async () => {
    if (!sessionId) return
    try {
      const res = await consultationApi.getSession(sessionId)
      setSession(res.data)
    } catch {
      // silently ignore background refresh failure
    }
  }, [sessionId])

  const chat = useWorkspaceChat(sessionId, session?.status)

  useEffect(() => {
    if (activeTab !== "summary" || !sessionId) return
    let mounted = true
    setSummaryLoading(true)
    consultationApi
      .getMemberFinalSummary(sessionId)
      .then((res) => {
        if (mounted) setSummary(res.data)
      })
      .catch((err) => {
        if (mounted && isSummaryNotFinalizedError(err)) setSummary(null)
      })
      .finally(() => {
        if (mounted) setSummaryLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [activeTab, sessionId])

  const breadcrumbs = [
    { label: t("workspace.breadcrumbConsultations"), to: "/app/general/consultations?tab=sessions" },
    { label: t("workspace.sessionTitle", { id: session?.id ?? sessionId ?? "" }) },
  ]

  if (!session) {
    return (
      <WorkspaceFallbackView
        loading={initialLoading}
        sessionId={sessionId}
        breadcrumbs={breadcrumbs}
        onBack={() => navigate("/app/general/consultations?tab=sessions")}
      />
    )
  }

  const doctorDisplayName = resolveDoctorName(session, t)
  const isOutsideSupportHours = checkOutsideSupportHours(session)
  const { isCompleted, readOnlyMode, readOnlyReason } = resolveReadOnlyInfo(session, isOutsideSupportHours, t)
  const canSend = session.status === "ACTIVE" && !readOnlyMode

  return (
    <Page fill bleed>
      <PageHeader
        compact
        className="px-4 sm:px-6 py-3 border-b border-border bg-background"
        breadcrumbs={breadcrumbs}
        icon={<Stethoscope className="w-5 h-5" />}
        title={t("workspace.sessionTitle", { id: session.id })}
        meta={
          <>
            {statusBadge(session.status)}
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <User className="h-3.5 w-3.5 text-primary" />
              <span className="font-medium text-foreground">{doctorDisplayName}</span>
            </span>
            {session.endsAt && (
              <span className="hidden sm:inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {t("workspace.endsAt", { date: formatDate(session.endsAt) })}
              </span>
            )}
          </>
        }
        actions={
          <WorkspaceHeaderActions
            session={session}
            activeTab={activeTab}
            canCall={canSend}
            onOpenRenewal={() => setIsRenewalOpen(true)}
            onOpenShare={() => setIsShareRecordOpen(true)}
            onOpenSummary={() => setActiveTab("summary")}
          />
        }
      />

      <PageBody className="gap-0 bg-background">
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <WorkspaceTabBar
            activeTab={activeTab}
            messagesCount={chat.messagesCount}
            isCompleted={isCompleted}
            onTabChange={setActiveTab}
          />

          {activeTab === "chat" && (
            <div className="flex-1 min-h-0 flex flex-col relative">
              <SessionContinuationBanner
                session={session}
                isDoctor={false}
                isMember={true}
                onSessionRefreshed={refreshSession}
              />

              {isOutsideSupportHours && (
                <div className="border-b border-warning-200 bg-warning-50 px-4 py-2 text-xs text-warning-900 flex items-center gap-2 shrink-0">
                  <Clock className="h-4 w-4 text-warning-600 shrink-0" />
                  <span>{t("workspace.outsideHoursBanner")}</span>
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto">
                <ChatMessageList
                  messages={chat.sortedMessages}
                  loadingMoreMessages={chat.loadingMoreMessages}
                  hasMoreMessages={chat.hasMoreMessages}
                  currentUserId={userSession?.userId}
                  isDoctor={false}
                  isMember={true}
                  onLoadMore={chat.handleLoadMoreMessages}
                />
              </div>

              <ChatComposer
                key={sessionId}
                sessionId={sessionId}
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
          )}

          {activeTab === "summary" && <WorkspaceSummaryTab loading={summaryLoading} summary={summary} />}
          {activeTab === "records" && (
            <WorkspaceRecordsTab session={session} onOpenShare={() => setIsShareRecordOpen(true)} />
          )}
        </div>
      </PageBody>

      <ShareHealthRecordDialog
        sessionId={session.id}
        sessionStatus={session.status}
        open={isShareRecordOpen}
        onOpenChange={setIsShareRecordOpen}
        onSharedSuccess={refreshSession}
      />

      <RenewalDialog
        session={session}
        open={isRenewalOpen}
        onOpenChange={setIsRenewalOpen}
        onSessionRefreshed={refreshSession}
      />
    </Page>
  )
}
