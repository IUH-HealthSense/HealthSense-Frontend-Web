import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"
import { useAuthStore } from "@/stores/auth-store"
import { useAppShell } from "@/components/layout/app-shell-context"
import { USER_ROLES } from "@/constants"
import { useToast } from "@/hooks/use-toast"

import { useConsultationSocket } from "./use-consultation-socket"
import { consultationApi, creditsApi } from "@/services"
import { CONSULTATION_CONFIRM_ERROR_MESSAGES } from "@/constants/credits"
import type { CreditWallet } from "@/types/credits"
import type { AdminDialogMode } from "../components/admin-action-dialog"
import type { RequestFormData } from "../components/create-request-panel"
import type {
  ConsultationMessageItem,
  ConsultationRequestItem,
  ConsultationSessionItem,
  HealthRecordItem,
  SendConsultationMessagePayload,
  CareServicePackage,
  ConsultationRequestReviewResponse,
  CareTerminationReason,
  CurrentQueueStateResponse,
  ConsultationQueueStatisticsResponse,
  DoctorCareProfileResponse,
  DoctorDispatchStatusResponse,
  DoctorConsultationOfferResponse,
} from "@/types/consultation"

export type AlertState = {
  type: "success" | "error"
  text: string
}

const DEFAULT_PAGE_SIZE = 10
const DEFAULT_CHAT_SIZE = 30

function readError(error: unknown, fallback: string) {
  const err = error as {
    response?: {
      data?: {
        message?: string
        error?: string
        detail?: string
      } | string
      status?: number
    }
    message?: string
  }
  const data = err?.response?.data
  if (typeof data === "string" && data.trim()) {
    return data
  }
  if (typeof data === "object" && data !== null) {
    return data.message || data.error || data.detail || err.message || fallback
  }
  return err.message || fallback
}

function localDateTimeIn(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

function makeClientMessageId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `client-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

type ApiErrorShape = {
  message?: string
  response?: {
    status?: number
    data?: {
      code?: number | string
      errorCode?: number | string
      message?: string
      detail?: string
    }
  }
}

function checkOutsideSupportHours(session: ConsultationSessionItem | null, isMember: boolean): boolean {
  if (!isMember || !session || session.status !== "ACTIVE") return false
  const jsonStr = (session as ConsultationSessionItem & { supportScheduleSnapshotJson?: string }).supportScheduleSnapshotJson
  if (!jsonStr) return false
  
  try {
    const schedule = JSON.parse(jsonStr) as { weekly?: Array<{ dayOfWeek?: string; start: string; end: string }> }
    if (!schedule.weekly || !Array.isArray(schedule.weekly) || schedule.weekly.length === 0) {
      return false
    }

    const now = new Date()
    const days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"]
    const currentDay = days[now.getDay()]
    const currentHour = now.getHours()
    const currentMinute = now.getMinutes()
    const currentTimeStr = `${currentHour.toString().padStart(2, "0")}:${currentMinute.toString().padStart(2, "0")}`

    const todaySlots = schedule.weekly.filter((s) => s.dayOfWeek === currentDay)
    if (todaySlots.length === 0) return true

    for (const slot of todaySlots) {
      if (currentTimeStr >= slot.start && currentTimeStr <= slot.end) {
        return false
      }
    }
    return true
  } catch {
    return false
  }
}

export function useConsultationsLogic() {
  const { effectiveRole } = useAppShell()
  const userSession = useAuthStore((state) => state.userSession)
  const isAdmin = effectiveRole === USER_ROLES.ADMIN || effectiveRole === USER_ROLES.SUPER_ADMIN
  const isDoctor = effectiveRole === USER_ROLES.DOCTOR
  const isMember = effectiveRole === USER_ROLES.MEMBER
  const { toast } = useToast()
  const { t } = useTranslation("consultation")

  const [alert, setAlert] = useState<AlertState | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [healthRecords, setHealthRecords] = useState<HealthRecordItem[]>([])
  const [packages] = useState<CareServicePackage[]>([])
  const [wallet, setWallet] = useState<CreditWallet | null>(null)
  const [requests, setRequests] = useState<ConsultationRequestItem[]>([])
  const [currentQueueState, setCurrentQueueState] = useState<CurrentQueueStateResponse | null>(null)
  const [queueStatistics, setQueueStatistics] = useState<ConsultationQueueStatisticsResponse | null>(null)
  const [insufficientCredits, setInsufficientCredits] = useState(false)
  const [isPendingConflictDialogOpen, setIsPendingConflictDialogOpen] = useState(false)
  const confirmLockRef = useRef(false)
  const [doctorDispatchStatus, setDoctorDispatchStatus] = useState<DoctorDispatchStatusResponse | null>(null)
  const [doctorCurrentOffer, setDoctorCurrentOffer] = useState<DoctorConsultationOfferResponse | null>(null)
  const [doctorCareProfile, setDoctorCareProfile] = useState<DoctorCareProfileResponse | null>(null)
  const [doctorProfileLoading, setDoctorProfileLoading] = useState(false)
  const [hasDoctorProfile, setHasDoctorProfile] = useState(false)
  const [isDoctorScheduleOpen, setIsDoctorScheduleOpen] = useState(false)
  const [sessions, setSessions] = useState<ConsultationSessionItem[]>([])
  const [selectedSession, setSelectedSession] = useState<ConsultationSessionItem | null>(null)
  const [messages, setMessages] = useState<ConsultationMessageItem[]>([])
  const [messageDraft, setMessageDraft] = useState("")
  const [attachmentUrl, setAttachmentUrl] = useState("")
  const [loadingMoreMessages, setLoadingMoreMessages] = useState(false)
  const [hasMoreMessages, setHasMoreMessages] = useState(false)
  const [requestForm, setRequestForm] = useState<RequestFormData>({
    packageId: "",
    reasonForCare: "",
    currentConcern: "",
    careGoal: "",
    memberNote: "",
    relevantSelfReportedContext: "",
    selectedHealthRecordIds: [],
    preferredDoctorId: "",
    healthRecordId: "",
    reason: "",
  })
  const [adminDialogMode, setAdminDialogMode] = useState<AdminDialogMode>(null)
  const [targetRequest, setTargetRequest] = useState<ConsultationRequestItem | null>(null)
  const [targetSession, setTargetSession] = useState<ConsultationSessionItem | null>(null)
  const [doctorId, setDoctorId] = useState("")
  const [endsAt, setEndsAt] = useState(() => localDateTimeIn(30))
  const [supportEndsAt, setSupportEndsAt] = useState(() => localDateTimeIn(33))
  const [reason, setReason] = useState("")
  const [terminationReason, setTerminationReason] = useState<CareTerminationReason | null>("ADMINISTRATIVE_CLOSURE")
  const [meaningfulCareOccurred, setMeaningfulCareOccurred] = useState<boolean>(true)

  const [adminFilters, setAdminFilters] = useState({
    status: "",
    memberId: "",
    preferredDoctorId: "",
    assignedDoctorId: "",
    fromDate: "",
    toDate: "",
  })

  const [isAdminRequestDetailOpen, setIsAdminRequestDetailOpen] = useState(false)
  const [isDoctorCandidatesOpen, setIsDoctorCandidatesOpen] = useState(false)
  const [isDoctorCareProfileOpen, setIsDoctorCareProfileOpen] = useState(false)
  const [targetDoctorId, setTargetDoctorId] = useState<string | null>(null)
  const [reservingDoctorId, setReservingDoctorId] = useState<number | string | null>(null)
  
  const [isMoreInfoDialogOpen, setIsMoreInfoDialogOpen] = useState(false)
  const [moreInfoNote, setMoreInfoNote] = useState("")
  const [moreInfoSelectedRecordIds, setMoreInfoSelectedRecordIds] = useState<string[]>([])
  const [isAdminMoreInfoDialogOpen, setIsAdminMoreInfoDialogOpen] = useState(false)
  const [adminMoreInfoReason, setAdminMoreInfoReason] = useState("")

  // Care Agreement Dialog State
  const [isAgreementDialogOpen, setIsAgreementDialogOpen] = useState(false)
  const [agreementTargetRequestId, setAgreementTargetRequestId] = useState<string | number | null>(null)

  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()),
    [messages]
  )

  const isOutsideSupportHours = useMemo(() => checkOutsideSupportHours(selectedSession, isMember), [selectedSession, isMember])

  const handleIncomingMessage = useCallback((message: ConsultationMessageItem) => {
    setMessages((current) => {
      if (current.some((item) => item.id === message.id)) {
        return current
      }
      return [...current, message]
    })
  }, [])

  const { status: socketStatus } = useConsultationSocket(
    !isAdmin && selectedSession ? selectedSession.id : null,
    handleIncomingMessage
  )

  const fetchCurrentQueueState = useCallback(async () => {
    if (!isMember) {
      setCurrentQueueState(null)
      return null
    }
    try {
      const res = await consultationApi.getCurrentQueueState()
      const data = res.data
      setCurrentQueueState(data)
      const activeSessionId = data?.phase === "ACTIVE_SESSION" && data?.sessionId ? data.sessionId : null
      if (activeSessionId) {
        setSessions((prev) => {
          if (!prev.some((s) => String(s.id) === String(activeSessionId))) {
            void consultationApi
              .getSession(activeSessionId)
              .then((sRes) => {
                if (sRes.data) {
                  setSessions((current) => {
                    if (current.some((c) => String(c.id) === String(sRes.data.id))) return current
                    return [sRes.data, ...current].sort((a, b) => {
                      const aActive = a.status === "ACTIVE" ? 1 : 0
                      const bActive = b.status === "ACTIVE" ? 1 : 0
                      if (aActive !== bActive) return bActive - aActive
                      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
                      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
                      if (timeA !== timeB) return timeB - timeA
                      return String(b.id).localeCompare(String(a.id), undefined, { numeric: true })
                    })
                  })
                }
              })
              .catch(() => {})
          }
          return prev
        })
      }
      return data
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape
      const code = apiErr?.response?.data?.code
      const status = apiErr?.response?.status
      if (status === 404 || code === 4001) {
        setCurrentQueueState(null)
      }
      return null
    }
  }, [isMember])

  const fetchDoctorCareProfile = useCallback(async () => {
    if (!isDoctor) return
    try {
      setDoctorProfileLoading(true)
      const res = await consultationApi.getMyDoctorCareProfile()
      setDoctorCareProfile(res.data)
      setHasDoctorProfile(true)
    } catch (err: unknown) {
      const apiErr = err as ApiErrorShape
      const code = apiErr?.response?.data?.code
      if (code === 4013 || apiErr?.response?.status === 404) {
        setDoctorCareProfile(null)
        setHasDoctorProfile(false)
        setDoctorDispatchStatus(null)
        setDoctorCurrentOffer(null)
      } else {
        setHasDoctorProfile(false)
      }
    } finally {
      setDoctorProfileLoading(false)
    }
  }, [isDoctor])

  const fetchDoctorDispatchAndOffer = useCallback(async () => {
    if (!isDoctor || !hasDoctorProfile) {
      if (!isDoctor) {
        setDoctorDispatchStatus(null)
        setDoctorCurrentOffer(null)
      }
      return
    }
    try {
      const statusRes = await consultationApi.getDoctorDispatchStatus()
      setDoctorDispatchStatus(statusRes.data)

      try {
        const offerRes = await consultationApi.getDoctorCurrentOffer()
        setDoctorCurrentOffer(offerRes.data)
      } catch (err: unknown) {
        if ((err as ApiErrorShape)?.response?.status === 404) {
          setDoctorCurrentOffer(null)
        }
      }
    } catch (err: unknown) {
      if ((err as ApiErrorShape)?.response?.data?.code === 4013) {
        setHasDoctorProfile(false)
        setDoctorDispatchStatus(null)
        setDoctorCurrentOffer(null)
      }
    }
  }, [isDoctor, hasDoctorProfile])

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true)
    }
    setAlert(null)
    try {
      const shouldLoadRecords = isMember
      const [requestResponse, sessionResponse, healthRecordResponse, queueResponse, queueStatsResponse, walletResponse] = await Promise.all([
        isAdmin
          ? consultationApi.listAdminRequests({ 
              page: 1, 
              size: DEFAULT_PAGE_SIZE,
              status: adminFilters.status || undefined,
              memberId: adminFilters.memberId.trim() || undefined,
              preferredDoctorId: adminFilters.preferredDoctorId.trim() || undefined,
              assignedDoctorId: adminFilters.assignedDoctorId.trim() || undefined,
              fromDate: adminFilters.fromDate ? new Date(adminFilters.fromDate).toISOString() : undefined,
              toDate: adminFilters.toDate ? new Date(adminFilters.toDate).toISOString() : undefined,
            })
          : isMember
            ? consultationApi.listMyRequests({ page: 1, size: DEFAULT_PAGE_SIZE })
            : Promise.resolve(null),
        isAdmin
          ? consultationApi.listAdminSessions({ page: 1, size: 50 })
          : consultationApi.listMySessions({ page: 1, size: 50 }),
        shouldLoadRecords
          ? consultationApi.listMyHealthRecords({ page: 1, size: DEFAULT_PAGE_SIZE })
          : Promise.resolve(null),
        isMember
          ? consultationApi.getCurrentQueueState().catch((err) => {
              if (err?.response?.status === 404 || err?.response?.data?.code === 4001) {
                return { data: null }
              }
              return { data: null }
            })
          : Promise.resolve(null),
        isMember
          ? consultationApi.getQueueStatistics().catch(() => ({ data: null }))
          : Promise.resolve(null),
        isMember
          ? creditsApi.getWallet().catch(() => ({ data: null }))
          : Promise.resolve(null),
      ])

      const loadedQueueState = queueResponse?.data ?? null
      setCurrentQueueState(loadedQueueState)
      if (queueStatsResponse?.data) {
        setQueueStatistics(queueStatsResponse.data)
      }
      if (walletResponse?.data) {
        setWallet(walletResponse.data)
      }

      const loadedSessions = [...(sessionResponse.data.content ?? [])]
      if (loadedQueueState?.sessionId && !loadedSessions.some((s) => String(s.id) === String(loadedQueueState.sessionId))) {
        try {
          const singleSessionRes = await consultationApi.getSession(loadedQueueState.sessionId)
          if (singleSessionRes.data) {
            loadedSessions.unshift(singleSessionRes.data)
          }
        } catch {
          // ignore transient error
        }
      }

      loadedSessions.sort((a, b) => {
        const aActive = a.status === "ACTIVE" ? 1 : 0
        const bActive = b.status === "ACTIVE" ? 1 : 0
        if (aActive !== bActive) return bActive - aActive

        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
        if (timeA !== timeB) return timeB - timeA
        return String(b.id).localeCompare(String(a.id), undefined, { numeric: true })
      })

      const loadedRequests = (requestResponse?.data.content ?? []).sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
        if (timeA !== timeB) return timeB - timeA
        return String(b.id).localeCompare(String(a.id), undefined, { numeric: true })
      })
      setRequests(loadedRequests)
      setSessions(loadedSessions)
      const records = healthRecordResponse?.data.content ?? []
      setHealthRecords(records)
      if (records.length > 0) {
        const latestId = String(records[0].id)
        setRequestForm((prev) => ({
          ...prev,
          selectedHealthRecordIds: [latestId],
          healthRecordId: latestId,
        }))
      } else {
        setRequestForm((prev) => ({
          ...prev,
          selectedHealthRecordIds: [],
          healthRecordId: "",
        }))
      }
      setSelectedSession((prev) => {
        let candidate: ConsultationSessionItem | null = null
        if (loadedQueueState?.phase === "ACTIVE_SESSION" && loadedQueueState.sessionId) {
          candidate = loadedSessions.find((s) => String(s.id) === String(loadedQueueState.sessionId)) || null
        }
        if (!candidate && prev) {
          candidate = loadedSessions.find((s) => String(s.id) === String(prev.id)) || null
        }
        if (!candidate) {
          return loadedSessions.length > 0 ? loadedSessions[0] : null
        }
        // Preserve referential equality if properties haven't changed to prevent cascading re-renders
        if (
          prev &&
          String(prev.id) === String(candidate.id) &&
          prev.status === candidate.status &&
          prev.continuationRound === candidate.continuationRound &&
          prev.endsAt === candidate.endsAt &&
          prev.summaryClosureStatus === candidate.summaryClosureStatus
        ) {
          return prev
        }
        return candidate
      })
      if (isDoctor) {
        void fetchDoctorCareProfile()
      }
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.loadDataFailed")) })
      setRequests([])
      setSessions([])
    } finally {
      setLoading(false)
    }
  }, [isAdmin, isMember, isDoctor, adminFilters, fetchDoctorCareProfile, t])

  // Initial fetch for doctor dispatch when profile becomes active
  useEffect(() => {
    if (isDoctor && hasDoctorProfile) {
      void fetchDoctorDispatchAndOffer()
    }
  }, [isDoctor, hasDoctorProfile, fetchDoctorDispatchAndOffer])

  // Polling for Member Queue updates
  useEffect(() => {
    if (!isMember) return

    if (currentQueueState?.phase === "QUEUE" || currentQueueState?.phase === "WAITING_CONFIRMATION") {
      const interval = setInterval(() => {
        void fetchCurrentQueueState()
      }, 4000)
      return () => clearInterval(interval)
    }
  }, [isMember, currentQueueState?.phase, fetchCurrentQueueState])

  // Polling for Doctor Dispatch and Offer updates ONLY when hasDoctorProfile is true
  useEffect(() => {
    if (!isDoctor || !hasDoctorProfile) return

    const interval = setInterval(() => {
      void fetchDoctorDispatchAndOffer()
    }, 4000)
    return () => clearInterval(interval)
  }, [isDoctor, hasDoctorProfile, fetchDoctorDispatchAndOffer])

  // Doctor Action Handlers
  const handleToggleDoctorDispatchStatus = useCallback(async (newStatus: "AVAILABLE" | "UNAVAILABLE") => {
    try {
      setActionLoading(true)
      const res = await consultationApi.updateDoctorDispatchStatus(newStatus)
      setDoctorDispatchStatus(res.data)
      toast({
        variant: "default",
        description:
          newStatus === "AVAILABLE"
            ? t("logic.toasts.dispatchAvailable")
            : t("logic.toasts.dispatchPaused"),
      })
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("logic.toasts.dispatchStatusUpdateFailed")) })
    } finally {
      setActionLoading(false)
    }
  }, [toast, t])

  const handleToggleDoctorStopAfterCurrentSession = useCallback(async (stop: boolean) => {
    try {
      const res = await consultationApi.updateDoctorDispatchPreferences(stop)
      setDoctorDispatchStatus(res.data)
      toast({
        variant: "default",
        description: stop
          ? t("logic.toasts.stopAfterSessionOn")
          : t("logic.toasts.stopAfterSessionOff"),
      })
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("logic.toasts.preferenceUpdateFailed")) })
    }
  }, [toast, t])

  const handleAcceptDoctorOffer = useCallback(async (offerId: string) => {
    try {
      setActionLoading(true)
      const res = await consultationApi.acceptDoctorOffer(offerId)
      setDoctorCurrentOffer(res.data)
      toast({
        variant: "default",
        description: t("logic.toasts.offerAccepted"),
      })
      await fetchDoctorDispatchAndOffer()
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("logic.toasts.offerAcceptFailed")) })
      await fetchDoctorDispatchAndOffer()
    } finally {
      setActionLoading(false)
    }
  }, [fetchDoctorDispatchAndOffer, toast, t])

  const handleRejectDoctorOffer = useCallback(async (offerId: string) => {
    try {
      setActionLoading(true)
      await consultationApi.rejectDoctorOffer(offerId)
      setDoctorCurrentOffer(null)
      toast({
        variant: "default",
        description: t("logic.toasts.offerRejected"),
      })
      await fetchDoctorDispatchAndOffer()
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("logic.toasts.offerRejectFailed")) })
      await fetchDoctorDispatchAndOffer()
    } finally {
      setActionLoading(false)
    }
  }, [fetchDoctorDispatchAndOffer, toast, t])

  // Clear stale state when the authenticated user or role changes
  const previousUserIdRef = useRef<string | number | undefined>(userSession?.userId)
  const previousRoleRef = useRef<string | undefined>(effectiveRole)

  useEffect(() => {
    if (
      previousUserIdRef.current !== userSession?.userId ||
      previousRoleRef.current !== effectiveRole
    ) {
      previousUserIdRef.current = userSession?.userId
      previousRoleRef.current = effectiveRole

      // Reset stale consultation state
      setSelectedSession(null)
      setCurrentQueueState(null)
      setDoctorDispatchStatus(null)
      setDoctorCurrentOffer(null)
      setMessages([])
      setRequests([])
      setSessions([])
      setHealthRecords([])
      setTargetRequest(null)
      setTargetSession(null)
      setAlert(null)
      void loadData()
    }
  }, [userSession?.userId, effectiveRole, loadData])

  useEffect(() => {
    queueMicrotask(() => void loadData())
  }, [loadData])

  useEffect(() => {
    if (!selectedSession || isAdmin) {
      return
    }

    // Role / ownership sanity check to prevent cross-account session pollution
    if (userSession?.userId) {
      const currentUid = String(userSession.userId)
      if (isMember && String(selectedSession.memberId) !== currentUid) {
        if (import.meta.env.DEV) {
          console.warn(
            `[Consultations] Stale session #${selectedSession.id} belongs to member #${selectedSession.memberId}, but current user is #${currentUid}. Clearing selectedSession.`
          )
        }
        setSelectedSession(null)
        setMessages([])
        void loadData()
        return
      }
      if (isDoctor && String(selectedSession.doctorId) !== currentUid) {
        if (import.meta.env.DEV) {
          console.warn(
            `[Consultations] Stale session #${selectedSession.id} belongs to doctor #${selectedSession.doctorId}, but current user is #${currentUid}. Clearing selectedSession.`
          )
        }
        setSelectedSession(null)
        setMessages([])
        void loadData()
        return
      }
    }

    if (selectedSession.status !== "ACTIVE" && selectedSession.status !== "COMPLETED") {
      setAlert({ type: "error", text: t("logic.alerts.sessionInactive") })
      setSelectedSession(null)
      setMessages([])
      return
    }

    let mounted = true
    consultationApi
      .listMessages(selectedSession.id, { page: 1, size: DEFAULT_CHAT_SIZE })
      .then((response) => {
        if (mounted) {
          setMessages(response.data.content)
          setHasMoreMessages(response.data.content.length === DEFAULT_CHAT_SIZE)
        }
      })
      .catch((error) => {
        if (mounted) {
          if (error?.response?.status === 409 || error?.response?.data?.code === 4003) {
            setAlert({ type: "error", text: t("logic.alerts.sessionCancelledOrInactive") })
            setSelectedSession(null)
          } else {
            setAlert({ type: "error", text: readError(error, t("logic.alerts.loadMessagesFailed")) })
          }
          setMessages([])
        }
      })

    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSession?.id, selectedSession?.status, isAdmin, userSession?.userId, isMember, isDoctor, t])

  const lastMarkedMessageIdRef = useRef<string | number | null>(null)
  useEffect(() => {
    if (isAdmin || !selectedSession || selectedSession.status !== "ACTIVE") return
    const lastMessage = sortedMessages.at(-1)
    if (lastMessage?.id && lastMarkedMessageIdRef.current !== lastMessage.id) {
      lastMarkedMessageIdRef.current = lastMessage.id
      void consultationApi.markRead(selectedSession.id, lastMessage.id).catch(() => undefined)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSession?.id, selectedSession?.status, sortedMessages.length, isAdmin])

  const handleLoadMoreMessages = useCallback(async () => {
    if (isAdmin || !selectedSession || loadingMoreMessages || !hasMoreMessages || messages.length === 0) {
      return
    }

    const oldestMessageId = sortedMessages[0]?.id
    if (!oldestMessageId) {
      return
    }

    setLoadingMoreMessages(true)
    try {
      const response = await consultationApi.listMessagesBefore(selectedSession.id, oldestMessageId, {
        page: 1,
        size: DEFAULT_CHAT_SIZE,
      })
      if (response.data.content.length > 0) {
        setMessages((prev) => {
          const newItems = response.data.content.filter((msg) => !prev.some((p) => p.id === msg.id))
          return [...prev, ...newItems]
        })
      }
      setHasMoreMessages(response.data.content.length === DEFAULT_CHAT_SIZE)
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.loadOlderMessagesFailed")) })
    } finally {
      setLoadingMoreMessages(false)
    }
  }, [isAdmin, selectedSession, loadingMoreMessages, hasMoreMessages, messages.length, sortedMessages, t])
  async function handleCreateRequest(event: FormEvent<HTMLFormElement>, onSuccess?: () => void) {
    event.preventDefault()
    setActionLoading(true)
    setAlert(null)
    setInsufficientCredits(false)
    try {
      if (!requestForm.reasonForCare.trim()) {
        setAlert({ type: "error", text: t("logic.alerts.reasonForCareRequired") })
        setActionLoading(false)
        return
      }
      if (!requestForm.currentConcern.trim()) {
        setAlert({ type: "error", text: t("logic.alerts.currentConcernRequired") })
        setActionLoading(false)
        return
      }

      if (healthRecords.length === 0) {
        setAlert({ type: "error", text: t("logic.alerts.ecgRequired") })
        setActionLoading(false)
        return
      }
      if (wallet && wallet.available <= 0) {
        setInsufficientCredits(true)
        setAlert({ type: "error", text: t("logic.alerts.noCreditsForQueue") })
        setActionLoading(false)
        return
      }

      if (
        currentQueueState &&
        (currentQueueState.queueStatus === "WAITING" ||
          currentQueueState.queueStatus === "OFFERING_DOCTOR" ||
          currentQueueState.queueStatus === "WAITING_CONFIRMATION" ||
          currentQueueState.queueStatus === "WAITING_MEMBER_CONFIRMATION" ||
          currentQueueState.phase === "QUEUE" ||
          currentQueueState.phase === "WAITING_CONFIRMATION" ||
          currentQueueState.phase === "ACTIVE_SESSION")
      ) {
        setIsPendingConflictDialogOpen(true)
        setActionLoading(false)
        return
      }

      const selectedIds =
        requestForm.selectedHealthRecordIds.length > 0
          ? requestForm.selectedHealthRecordIds
          : healthRecords.length > 0
            ? [String(healthRecords[0].id)]
            : undefined

      const res = await consultationApi.createQueueRequest({
        reasonForCare: requestForm.reasonForCare.trim(),
        currentConcern: requestForm.currentConcern.trim(),
        careGoal: requestForm.careGoal.trim() || undefined,
        memberNote: requestForm.memberNote.trim() || undefined,
        relevantSelfReportedContext: requestForm.relevantSelfReportedContext.trim() || undefined,
        selectedHealthRecordIds: selectedIds,
      })

      setInsufficientCredits(false)
      setRequestForm({
        packageId: "",
        reasonForCare: "",
        currentConcern: "",
        careGoal: "",
        memberNote: "",
        relevantSelfReportedContext: "",
        selectedHealthRecordIds: healthRecords.length > 0 ? [String(healthRecords[0].id)] : [],
        preferredDoctorId: "",
        healthRecordId: healthRecords.length > 0 ? String(healthRecords[0].id) : "",
        reason: "",
      })
      const queueNumber = res.data?.queueNumber
      const queueNumberStr = queueNumber ? ` #${String(queueNumber).padStart(3, "0")}` : ""
      setAlert({
        type: "success",
        text: t("logic.alerts.queueJoined", { queueNumber: queueNumberStr }),
      })
      window.dispatchEvent(new CustomEvent("credits:refresh"))
      await fetchCurrentQueueState()
      await loadData()
      if (onSuccess) {
        onSuccess()
      }
    } catch (error: unknown) {
      const apiErr = error as ApiErrorShape
      const status = apiErr?.response?.status
      const errorCode = apiErr?.response?.data?.code || apiErr?.response?.data?.errorCode
      const errorMsg = apiErr?.response?.data?.message || apiErr?.response?.data?.detail || ""

      const isPendingConflict =
        status === 409 &&
        (Number(errorCode) === 4005 ||
          Number(errorCode) === 4004 ||
          String(errorCode) === "4005" ||
          String(errorCode) === "4004" ||
          String(errorMsg).toLowerCase().includes("pending consultation request") ||
          String(errorMsg).toLowerCase().includes("active consultation") ||
          String(errorMsg).toLowerCase().includes("already has a pending"))

      if (isPendingConflict) {
        setIsPendingConflictDialogOpen(true)
        void fetchCurrentQueueState()
        return
      }

      const isInsufficient =
        status === 409 &&
        (Number(errorCode) === 4100 ||
          String(errorCode) === "4100" ||
          // So khớp thông báo từ backend chứa chữ "lượt" (viết bằng mã unicode)
          String(errorMsg).toLowerCase().includes("l\u01b0\u1ee3t") ||
          String(errorMsg).toLowerCase().includes("credit"))

      if (isInsufficient) {
        setInsufficientCredits(true)
        setAlert({
          type: "error",
          text: t("logic.alerts.insufficientCreditsForQueue"),
        })
      } else {
        setAlert({ type: "error", text: readError(error, t("logic.alerts.createRequestFailed")) })
      }
    } finally {
      setActionLoading(false)
    }
  }

  async function handleConfirmQueue(offerId: string) {
    if (!currentQueueState || confirmLockRef.current) return
    confirmLockRef.current = true
    setActionLoading(true)
    setAlert(null)
    try {
      const res = await consultationApi.confirmQueueRequest(currentQueueState.requestId, { offerId })
      const session = res.data
      setAlert({ type: "success", text: t("logic.alerts.queueConfirmed") })
      toast({
        title: t("logic.toasts.sessionActivatedTitle"),
        description: t("logic.toasts.sessionActivatedDescription"),
      })
      window.dispatchEvent(new CustomEvent("credits:refresh"))
      await fetchCurrentQueueState()
      await loadData()
      setSelectedSession(session)
    } catch (error: unknown) {
      const apiErr = error as ApiErrorShape
      const status = apiErr?.response?.status
      const rawCode = apiErr?.response?.data?.code || apiErr?.response?.data?.errorCode
      const code = Number(rawCode)
      const errorMsg = apiErr?.response?.data?.message || ""

      // So khớp thông báo từ backend chứa chữ "lượt" (viết bằng mã unicode)
      if (code === 4100 || (status === 409 && String(errorMsg).toLowerCase().includes("l\u01b0\u1ee3t"))) {
        setInsufficientCredits(true)
        window.dispatchEvent(new CustomEvent("credits:refresh"))
        setAlert({
          type: "error",
          text: CONSULTATION_CONFIRM_ERROR_MESSAGES[4100] || t("logic.alerts.insufficientCreditsAtStart"),
        })
        toast({
          variant: "destructive",
          title: t("logic.toasts.insufficientCreditsTitle"),
          description: t("logic.toasts.insufficientCreditsDescription"),
        })
        await fetchCurrentQueueState()
      } else if (code === 4004) {
        setAlert({
          type: "error",
          text: CONSULTATION_CONFIRM_ERROR_MESSAGES[4004],
        })
        await fetchCurrentQueueState()
        await loadData()
      } else if (code && CONSULTATION_CONFIRM_ERROR_MESSAGES[code]) {
        setAlert({
          type: "error",
          text: CONSULTATION_CONFIRM_ERROR_MESSAGES[code],
        })
        await fetchCurrentQueueState()
      } else {
        setAlert({ type: "error", text: readError(error, t("logic.alerts.confirmQueueFailed")) })
        await fetchCurrentQueueState()
      }
    } finally {
      confirmLockRef.current = false
      setActionLoading(false)
    }
  }

  async function handleCancelQueue(requestId: string | number) {
    setActionLoading(true)
    setAlert(null)
    try {
      await consultationApi.cancelQueueRequest(requestId)
      setAlert({ type: "success", text: t("logic.alerts.leftQueue") })
      setCurrentQueueState(null)
      window.dispatchEvent(new CustomEvent("credits:refresh"))
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.cancelQueueFailed")) })
      await fetchCurrentQueueState()
    } finally {
      setActionLoading(false)
    }
  }

  async function handleCancelRequest(requestId: string | number) {
    setActionLoading(true)
    setAlert(null)
    try {
      await consultationApi.cancelRequest(requestId)
      setAlert({ type: "success", text: t("logic.alerts.requestCancelled") })
      window.dispatchEvent(new CustomEvent("credits:refresh"))
      await fetchCurrentQueueState()
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.cancelRequestFailed")) })
    } finally {
      setActionLoading(false)
    }
  }

  function openApproveDialog(request: ConsultationRequestItem) {
    setTargetRequest(request)
    setDoctorId(String(request.preferredDoctorId ?? ""))
    setReason("")
    setAdminDialogMode("approve")
  }

  function openRejectDialog(request: ConsultationRequestItem | ConsultationRequestReviewResponse | string | number) {
    if (typeof request === "string" || typeof request === "number") {
      const found = requests.find((r) => String(r.id) === String(request))
      if (found) setTargetRequest(found)
    } else {
      setTargetRequest(request as ConsultationRequestItem)
    }
    setReason("")
    setAdminDialogMode("reject")
  }

  function openMoreInfoDialog(request: ConsultationRequestItem) {
    setTargetRequest(request)
    setMoreInfoNote("")
    setMoreInfoSelectedRecordIds([])
    setIsMoreInfoDialogOpen(true)
  }

  function openAgreementDialog(request: ConsultationRequestItem) {
    setAgreementTargetRequestId(request.id)
    setIsAgreementDialogOpen(true)
  }

  async function handleSubmitMoreInfo() {
    if (!targetRequest || !moreInfoNote.trim()) return
    setActionLoading(true)
    setAlert(null)
    try {
      await consultationApi.submitMoreInfo(targetRequest.id, {
        additionalNote: moreInfoNote.trim(),
        responseNote: moreInfoNote.trim(),
        selectedHealthRecordIds: moreInfoSelectedRecordIds.length > 0 ? moreInfoSelectedRecordIds : undefined,
        healthRecordId: moreInfoSelectedRecordIds[0] ? moreInfoSelectedRecordIds[0] : undefined,
      })
      setAlert({ type: "success", text: t("logic.alerts.moreInfoSubmitted", { id: targetRequest.id }) })
      setIsMoreInfoDialogOpen(false)
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.submitMoreInfoFailed")) })
    } finally {
      setActionLoading(false)
    }
  }

  function openAdminRequestDetail(request: ConsultationRequestItem) {
    setTargetRequest(request)
    setIsAdminRequestDetailOpen(true)
  }

  function openDoctorCandidates(request: ConsultationRequestItem | ConsultationRequestReviewResponse) {
    setIsAdminRequestDetailOpen(false)
    setTargetRequest(request as ConsultationRequestItem)
    // Small delay to allow the first dialog's overlay to unmount gracefully
    setTimeout(() => {
      setIsDoctorCandidatesOpen(true)
    }, 150)
  }

  function openDoctorCareProfile(doctorId: string) {
    setTargetDoctorId(doctorId)
    setIsDoctorCareProfileOpen(true)
  }

  async function handleReserveDoctor(doctorId: number | string) {
    if (!targetRequest) return
    setActionLoading(true)
    setReservingDoctorId(doctorId)
    setAlert(null)
    try {
      await consultationApi.approveRequest(targetRequest.id, { doctorId })
      setAlert({ type: "success", text: t("logic.alerts.doctorReserved") })
      toast({
        title: t("logic.toasts.doctorAssignedTitle"),
        description: t("logic.toasts.doctorAssignedDescription"),
      })
      setIsDoctorCandidatesOpen(false)
      setIsAdminRequestDetailOpen(false)
      await loadData()
    } catch (error) {
      const errorMsg = readError(error, t("logic.alerts.assignDoctorFailed"))
      setAlert({ type: "error", text: errorMsg })
      toast({
        variant: "destructive",
        title: t("logic.toasts.doctorAssignFailedTitle"),
        description: errorMsg,
      })
    } finally {
      setActionLoading(false)
      setReservingDoctorId(null)
    }
  }

  function openAdminRequestMoreInfo(request: ConsultationRequestReviewResponse) {
    setTargetRequest(request as unknown as ConsultationRequestItem)
    setAdminMoreInfoReason("")
    setIsAdminMoreInfoDialogOpen(true)
  }

  async function handleAdminSubmitMoreInfoRequest() {
    if (!targetRequest || !adminMoreInfoReason.trim()) return
    setActionLoading(true)
    setAlert(null)
    try {
      await consultationApi.requestMoreInfo(targetRequest.id, { reason: adminMoreInfoReason.trim() })
      setAlert({ type: "success", text: t("logic.alerts.moreInfoRequested", { id: targetRequest.id }) })
      setIsAdminMoreInfoDialogOpen(false)
      setIsAdminRequestDetailOpen(false)
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.requestMoreInfoFailed")) })
    } finally {
      setActionLoading(false)
    }
  }

  function openCloseDialog(session: ConsultationSessionItem) {
    setTargetSession(session)
    setReason("")
    setTerminationReason("ADMINISTRATIVE_CLOSURE")
    // Default meaningfulCareOccurred: true for ACTIVE, false for SCHEDULED
    setMeaningfulCareOccurred(session.status === "ACTIVE")
    setAdminDialogMode("close")
  }

  async function handleAdminDialogSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionLoading(true)
    setAlert(null)
    try {
      if (adminDialogMode === "approve" && targetRequest) {
        if (!doctorId || !doctorId.trim()) {
          setAlert({ type: "error", text: t("logic.alerts.doctorIdRequired") })
          setActionLoading(false)
          return
        }
        await consultationApi.approveRequest(targetRequest.id, {
          doctorId: doctorId.trim(),
        })
        setAlert({ type: "success", text: t("logic.alerts.requestApproved", { id: targetRequest.id }) })
      }

      if (adminDialogMode === "reject" && targetRequest) {
        await consultationApi.rejectRequest(targetRequest.id, { rejectionReason: reason.trim() })
        setAlert({ type: "success", text: t("logic.alerts.requestRejected", { id: targetRequest.id }) })
      }

      if (adminDialogMode === "close" && targetSession) {
        await consultationApi.closeSession(targetSession.id, {
          closeReason: reason.trim(),
          terminationReason: terminationReason,
          meaningfulCareOccurred: meaningfulCareOccurred,
        })
        setAlert({ type: "success", text: t("logic.alerts.sessionClosed", { id: targetSession.id }) })
      }

      setAdminDialogMode(null)
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.adminActionFailed")) })
    } finally {
      setActionLoading(false)
    }
  }

  async function handleExpireOverdue() {
    setActionLoading(true)
    setAlert(null)
    try {
      await consultationApi.expireOverdueSessions()
      setAlert({ type: "success", text: t("logic.alerts.expireOverdueRequested") })
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.expireOverdueFailed")) })
    } finally {
      setActionLoading(false)
    }
  }

  async function handleExpireWaitingPayment() {
    setActionLoading(true)
    setAlert(null)
    try {
      await consultationApi.expireWaitingPaymentRequests()
      setAlert({ type: "success", text: t("logic.alerts.expireWaitingPaymentRequested") })
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.expireWaitingPaymentFailed")) })
    } finally {
      setActionLoading(false)
    }
  }

  async function handleActivateScheduledSessions() {
    setActionLoading(true)
    setAlert(null)
    try {
      await consultationApi.activateScheduledSessions()
      setAlert({ type: "success", text: t("logic.alerts.activateScheduledRequested") })
      await loadData()
    } catch (error) {
      setAlert({ type: "error", text: readError(error, t("logic.alerts.activateScheduledFailed")) })
    } finally {
      setActionLoading(false)
    }
  }

  async function handleSendMessage(event: FormEvent<HTMLFormElement>, contentOverride?: string) {
    event.preventDefault()
    if (!selectedSession || selectedSession.status !== "ACTIVE") {
      return
    }

    const content = (contentOverride !== undefined ? contentOverride : messageDraft).trim()
    const fileUrl = attachmentUrl.trim()
    if (!content && !fileUrl) {
      return
    }

    const payload: SendConsultationMessagePayload = fileUrl
      ? {
          type: fileUrl.match(/\.(png|jpe?g|webp|gif)(\?|$)/i) ? "IMAGE" : "FILE",
          content: content || undefined,
          attachmentUrl: fileUrl,
          attachmentName: fileUrl.split("/").pop()?.split("?")[0] || "attachment",
          clientMessageId: makeClientMessageId(),
        }
      : {
          type: "TEXT",
          content,
          clientMessageId: makeClientMessageId(),
        }

    setActionLoading(true)
    setAlert(null)
    try {
      // Gửi luôn qua HTTP POST (kiến trúc: gửi = HTTP, nghe = WS).
      // Server phát tin vào topic sau khi lưu; nếu socket của mình đang nối
      // thì tin sẽ dội về qua topic — handleIncomingMessage đã chống trùng
      // theo message.id (POST response và frame WS mang cùng id) nên an toàn.
      const response = await consultationApi.sendMessage(selectedSession.id, payload)
      handleIncomingMessage(response.data)
      setMessageDraft("")
      setAttachmentUrl("")
    } catch (error: unknown) {
      const apiErr = error as ApiErrorShape
      const errStr = String(apiErr?.response?.data?.message || apiErr?.message || "")
      if (apiErr?.response?.status === 409 || apiErr?.response?.data?.code === 4003) {
        setAlert({ type: "error", text: t("logic.alerts.sessionInactive") })
        setSelectedSession(null)
      } else if (errStr.toLowerCase().includes("support hours") || errStr.toLowerCase().includes("support_hours")) {
        setAlert({ type: "error", text: t("logic.alerts.outsideSupportHoursSend") })
        // Do not clear message draft so they don't lose their text
      } else {
        setAlert({ type: "error", text: readError(error, t("logic.alerts.sendMessageFailed")) })
      }
    } finally {
      setActionLoading(false)
    }
  }

  const handleInitiatePayment = useCallback(async (requestId: string | number) => {
    setActionLoading(true)
    try {
      const response = await consultationApi.createConsultationPayment(requestId)
      const data = response.data
      
      if (data.status === "PENDING" && data.checkoutUrl) {
        localStorage.setItem("healthsense.pendingPaymentRequestId", String(requestId))
        window.location.href = data.checkoutUrl
      } else if (data.status === "PAID") {
        toast({
          title: t("logic.toasts.paymentSuccessTitle"),
          description: t("logic.toasts.paymentSuccessDescription"),
        })
        await loadData()
      } else {
        toast({
          title: t("logic.toasts.paymentNoticeTitle"),
          description: t("logic.toasts.paymentCurrentStatus", { status: data.status }),
        })
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: t("logic.toasts.paymentInitFailedTitle"),
        description: readError(error, t("logic.toasts.paymentInitFailedDescription")),
      })
    } finally {
      setActionLoading(false)
    }
  }, [loadData, toast, t])

  return {
    isAdmin,
    isDoctor,
    isMember,
    userSession,
    alert,
    setAlert,
    loading,
    actionLoading,
    healthRecords,
    packages,
    wallet,
    requests,
    sessions,
    selectedSession,
    setSelectedSession,
    sortedMessages,
    loadingMoreMessages,
    hasMoreMessages,
    socketStatus,
    messageDraft,
    setMessageDraft,
    attachmentUrl,
    setAttachmentUrl,
    isOutsideSupportHours,
    requestForm,
    setRequestForm,
    adminDialogMode,
    setAdminDialogMode,
    targetRequest,
    targetSession,
    doctorId,
    setDoctorId,
    endsAt,
    setEndsAt,
    supportEndsAt,
    setSupportEndsAt,
    reason,
    setReason,
    terminationReason,
    setTerminationReason,
    meaningfulCareOccurred,
    setMeaningfulCareOccurred,
    currentQueueState,
    queueStatistics,
    insufficientCredits,
    setInsufficientCredits,
    isPendingConflictDialogOpen,
    setIsPendingConflictDialogOpen,
    fetchCurrentQueueState,
    doctorDispatchStatus,
    doctorCurrentOffer,
    fetchDoctorDispatchAndOffer,
    doctorCareProfile,
    doctorProfileLoading,
    hasDoctorProfile,
    isDoctorScheduleOpen,
    setIsDoctorScheduleOpen,
    fetchDoctorCareProfile,
    handleToggleDoctorDispatchStatus,
    handleToggleDoctorStopAfterCurrentSession,
    handleAcceptDoctorOffer,
    handleRejectDoctorOffer,
    loadData,
    handleCreateRequest,
    handleConfirmQueue,
    handleCancelQueue,
    handleCancelRequest,
    openApproveDialog,
    openRejectDialog,
    openCloseDialog,
    handleAdminDialogSubmit,
    handleExpireOverdue,
    handleExpireWaitingPayment,
    handleActivateScheduledSessions,
    handleSendMessage,
    handleLoadMoreMessages,
    isMoreInfoDialogOpen,
    setIsMoreInfoDialogOpen,
    moreInfoNote,
    setMoreInfoNote,
    moreInfoSelectedRecordIds,
    setMoreInfoSelectedRecordIds,
    openMoreInfoDialog,
    handleSubmitMoreInfo,
    isAgreementDialogOpen,
    setIsAgreementDialogOpen,
    agreementTargetRequestId,
    openAgreementDialog,
    adminFilters,
    setAdminFilters,
    isAdminRequestDetailOpen,
    setIsAdminRequestDetailOpen,
    isDoctorCandidatesOpen,
    setIsDoctorCandidatesOpen,
    isDoctorCareProfileOpen,
    setIsDoctorCareProfileOpen,
    targetDoctorId,
    setTargetDoctorId,
    reservingDoctorId,
    openAdminRequestDetail,
    openDoctorCandidates,
    openDoctorCareProfile,
    handleReserveDoctor,
    isAdminMoreInfoDialogOpen,
    setIsAdminMoreInfoDialogOpen,
    adminMoreInfoReason,
    setAdminMoreInfoReason,
    openAdminRequestMoreInfo,
    handleAdminSubmitMoreInfoRequest,
    handleInitiatePayment,
  }
}
