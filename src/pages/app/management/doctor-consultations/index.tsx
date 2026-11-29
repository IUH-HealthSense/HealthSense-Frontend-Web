import { useEffect, useState, useCallback, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"
import { ShieldAlert, Stethoscope } from "lucide-react"

import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { LifestyleStripBanner } from "@/components/illustrations/lifestyle"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { USER_ROLES } from "@/constants"
import { useAppShell } from "@/components/layout/app-shell-context"

import { consultationApi } from "@/services"
import type {
  ConsultationSessionItem,
  DoctorConsultationSessionResponse,
  DoctorDispatchStatusResponse,
  DoctorConsultationOfferResponse,
  DoctorCareProfileResponse,
} from "@/types/consultation"
import { DoctorSessionDetailDialog } from "@/pages/app/general/consultations/components/doctor-session-detail-dialog"
import { DoctorDispatchHeader } from "@/pages/app/management/doctor-consultations/components/doctor-dispatch-header"
import { DoctorOfferCard } from "@/pages/app/management/doctor-consultations/components/doctor-offer-card"
import { DoctorScheduleDialog } from "@/pages/app/management/doctor-consultations/components/doctor-schedule-dialog"
import { DoctorSessionsTable } from "@/pages/app/management/doctor-consultations/components/doctor-sessions-table"

function readError(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || fallback
}

export default function DoctorSessionsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation("management")
  const { toast } = useToast()
  const { effectiveRole } = useAppShell()
  const isDoctor = effectiveRole === USER_ROLES.DOCTOR

  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [sessions, setSessions] = useState<DoctorConsultationSessionResponse[]>([])
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(10)
  const [totalElements, setTotalElements] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedSessionId, setSelectedSessionId] = useState<string | number | null>(null)

  const handleDoctorDetailOpenChange = useCallback((open: boolean) => {
    if (!open) setSelectedSessionId(null)
  }, [])

  // Queue Dispatch V1 States
  const [dispatchStatus, setDispatchStatus] = useState<DoctorDispatchStatusResponse | null>(null)
  const [currentOffer, setCurrentOffer] = useState<DoctorConsultationOfferResponse | null>(null)
  const isPollingRef = useRef(false)

  // Doctor Care Profile States
  const [careProfile, setCareProfile] = useState<DoctorCareProfileResponse | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [hasProfile, setHasProfile] = useState(false)
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)

  // Load sessions list
  const loadSessions = useCallback(async (pageNum: number, pageSize = size) => {
    if (!isDoctor) return
    try {
      setLoading(true)
      const [doctorRes, mySessionsRes] = await Promise.allSettled([
        consultationApi.getDoctorSessions({ page: pageNum, size: pageSize }),
        consultationApi.listMySessions({ page: pageNum, size: pageSize }),
      ])

      const mySessionsMap = new Map<string, ConsultationSessionItem & { packageNameSnapshot?: string | null }>()
      if (mySessionsRes.status === "fulfilled" && mySessionsRes.value.data?.content) {
        for (const s of mySessionsRes.value.data.content) {
          mySessionsMap.set(String(s.id), s)
        }
      }

      const rawData: DoctorConsultationSessionResponse[] =
        doctorRes.status === "fulfilled" ? (doctorRes.value.data?.content || []) : []

      // Merge enriched metadata from mySessions (which contains full ConsultationSessionResponse)
      const mergedData = rawData.map((session) => {
        const mySession = mySessionsMap.get(String(session.id))
        return {
          ...session,
          summaryClosureStatus: session.summaryClosureStatus || mySession?.summaryClosureStatus || null,
          summaryDueAt: session.summaryDueAt || mySession?.summaryDueAt || null,
          memberDisplayName:
            session.member?.displayName || session.memberDisplayName || mySession?.memberDisplayName || null,
          packageNameSnapshot: session.packageNameSnapshot || mySession?.packageNameSnapshot || null,
          flowType: session.flowType || mySession?.flowType || undefined,
          meaningfulCareOccurred: session.meaningfulCareOccurred ?? mySession?.meaningfulCareOccurred ?? null,
        }
      })

      // For any COMPLETED sessions where summaryClosureStatus is NOT yet SUMMARY_FINALIZED,
      // check getDoctorFinalSummary directly so any existing finalized summary is recognized accurately!
      const completedToVerify = mergedData.filter(
        (s) =>
          s.status === "COMPLETED" &&
          s.summaryClosureStatus !== "SUMMARY_FINALIZED" &&
          s.summaryClosureStatus !== "FINALIZED"
      )

      if (completedToVerify.length > 0) {
        const summaryChecks = await Promise.allSettled(
          completedToVerify.map((s) => consultationApi.getDoctorFinalSummary(s.id))
        )

        summaryChecks.forEach((checkResult, idx) => {
          if (checkResult.status === "fulfilled" && checkResult.value.data) {
            const summary = checkResult.value.data
            const target = completedToVerify[idx]
            if (summary.status === "FINALIZED" || Boolean(summary.finalizedAt)) {
              target.summaryClosureStatus = "SUMMARY_FINALIZED"
            } else if (summary.status === "DRAFT" || summary.summary) {
              ;(target as DoctorConsultationSessionResponse & { hasDraft?: boolean }).hasDraft = true
            }
          }
        })
      }

      const sortedData = [...mergedData].sort((a, b) => {
        const aActive = a.status === "ACTIVE" ? 1 : 0
        const bActive = b.status === "ACTIVE" ? 1 : 0
        if (aActive !== bActive) return bActive - aActive

        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
        if (timeA !== timeB) return timeB - timeA
        return String(b.id).localeCompare(String(a.id), undefined, { numeric: true })
      })

      setSessions(sortedData)
      const resData = doctorRes.status === "fulfilled" ? doctorRes.value.data : null
      setTotalElements(resData?.totalElements ?? sortedData.length)
      setTotalPages(resData?.totalPages ?? 1)
      setPage(resData?.page ?? pageNum)
    } catch (error: unknown) {
      const err = error as { response?: { status?: number } }
      if (err?.response?.status === 403) {
        toast({ variant: "destructive", description: i18n.t("management:doctorConsultations.page.toast.noDoctorAccess") })
      } else {
        toast({ variant: "destructive", description: readError(error, i18n.t("management:doctorConsultations.page.toast.loadSessionsError")) })
      }
    } finally {
      setLoading(false)
    }
  }, [isDoctor, size, toast])

  // Fetch Care Profile (Precondition for Dispatch V1)
  const fetchCareProfile = useCallback(async () => {
    if (!isDoctor) return
    try {
      setProfileLoading(true)
      const res = await consultationApi.getMyDoctorCareProfile()
      setCareProfile(res.data)
      setHasProfile(true)
    } catch (err: unknown) {
      const error = err as { response?: { status?: number; data?: { code?: number } } }
      const errCode = error.response?.data?.code
      if (errCode === 4013 || error.response?.status === 404) {
        // Missing care profile - Expected for newly assigned doctors
        setCareProfile(null)
        setHasProfile(false)
        setDispatchStatus(null)
        setCurrentOffer(null)
      } else {
        setHasProfile(false)
        toast({
          variant: "destructive",
          description: readError(err, i18n.t("management:doctorConsultations.page.toast.loadCareProfileError")),
        })
      }
    } finally {
      setProfileLoading(false)
    }
  }, [isDoctor, toast])

  const lastBusySessionIdRef = useRef<number | string | null>(null)
  const loadSessionsRef = useRef(loadSessions)
  useEffect(() => {
    loadSessionsRef.current = loadSessions
  }, [loadSessions])

  const fetchCareProfileRef = useRef(fetchCareProfile)
  useEffect(() => {
    fetchCareProfileRef.current = fetchCareProfile
  }, [fetchCareProfile])

  // Fetch Dispatch Status & Current Offer (ONLY if hasProfile is true)
  const fetchDispatchAndOffer = useCallback(async () => {
    if (!isDoctor || !hasProfile) return
    try {
      // 1. Fetch dispatch status
      const statusRes = await consultationApi.getDoctorDispatchStatus()
      const newStatus = statusRes.data
      setDispatchStatus(newStatus)

      // 2. Fetch current offer
      try {
        const offerRes = await consultationApi.getDoctorCurrentOffer()
        setCurrentOffer(offerRes.data)
      } catch (err: unknown) {
        const error = err as { response?: { status?: number } }
        if (error.response?.status === 404) {
          setCurrentOffer(null)
        }
      }

      // If doctor is BUSY and has a NEW busySessionId, refresh sessions
      if (newStatus.dispatchStatus === "BUSY" && newStatus.busySessionId) {
        if (lastBusySessionIdRef.current !== newStatus.busySessionId) {
          lastBusySessionIdRef.current = newStatus.busySessionId
          void loadSessionsRef.current(1, size)
        }
      } else {
        lastBusySessionIdRef.current = null
      }
    } catch (err: unknown) {
      const error = err as { response?: { data?: { code?: number } } }
      if (error.response?.data?.code === 4013) {
        setHasProfile(false)
        setDispatchStatus(null)
        setCurrentOffer(null)
      }
    }
  }, [isDoctor, hasProfile, size])

  const fetchDispatchAndOfferRef = useRef(fetchDispatchAndOffer)
  useEffect(() => {
    fetchDispatchAndOfferRef.current = fetchDispatchAndOffer
  }, [fetchDispatchAndOffer])

  // Initial load
  useEffect(() => {
    if (isDoctor) {
      void loadSessionsRef.current(1, size)
      void fetchCareProfileRef.current()
    }
  }, [isDoctor, size])

  // Polling ONLY when doctor is active AND hasProfile is true
  useEffect(() => {
    if (!isDoctor || !hasProfile) return

    // Fetch immediately once profile is available
    void fetchDispatchAndOfferRef.current()

    const timer = setInterval(() => {
      if (isPollingRef.current) return
      isPollingRef.current = true
      fetchDispatchAndOfferRef.current().finally(() => {
        isPollingRef.current = false
      })
    }, 4000)

    return () => clearInterval(timer)
  }, [isDoctor, hasProfile])

  // Handler: toggle dispatch status AVAILABLE <-> UNAVAILABLE
  const handleToggleDispatchStatus = async (newStatus: "AVAILABLE" | "UNAVAILABLE") => {
    try {
      setActionLoading(true)
      const res = await consultationApi.updateDoctorDispatchStatus(newStatus)
      setDispatchStatus(res.data)
      toast({
        variant: "default",
        description:
          newStatus === "AVAILABLE"
            ? t("doctorConsultations.page.toast.dispatchAvailable")
            : t("doctorConsultations.page.toast.dispatchUnavailable"),
      })
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("doctorConsultations.page.toast.updateDispatchStatusError")) })
    } finally {
      setActionLoading(false)
    }
  }

  // Handler: toggle stop after current session
  const handleToggleStopAfterCurrentSession = async (stop: boolean) => {
    try {
      const res = await consultationApi.updateDoctorDispatchPreferences(stop)
      setDispatchStatus(res.data)
      toast({
        variant: "default",
        description: stop
          ? t("doctorConsultations.page.toast.stopAfterSessionOn")
          : t("doctorConsultations.page.toast.stopAfterSessionOff"),
      })
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("doctorConsultations.page.toast.updatePreferencesError")) })
    }
  }

  // Handler: Accept consultation offer
  const handleAcceptOffer = async (offerId: string) => {
    try {
      setActionLoading(true)
      const res = await consultationApi.acceptDoctorOffer(offerId)
      setCurrentOffer(res.data)
      toast({
        variant: "default",
        description: t("doctorConsultations.page.toast.offerAccepted"),
      })
      // Immediately refetch dispatch status
      await fetchDispatchAndOffer()
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("doctorConsultations.page.toast.acceptOfferError")) })
      await fetchDispatchAndOffer()
    } finally {
      setActionLoading(false)
    }
  }

  // Handler: Reject consultation offer
  const handleRejectOffer = async (offerId: string) => {
    try {
      setActionLoading(true)
      await consultationApi.rejectDoctorOffer(offerId)
      setCurrentOffer(null)
      toast({
        variant: "default",
        description: t("doctorConsultations.page.toast.offerRejected"),
      })
      await fetchDispatchAndOffer()
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("doctorConsultations.page.toast.rejectOfferError")) })
      await fetchDispatchAndOffer()
    } finally {
      setActionLoading(false)
    }
  }

  if (!isDoctor) {
    return (
      <Page>
        <PageBody className="items-center justify-center text-center gap-0 py-20">
          <ShieldAlert className="h-12 w-12 text-danger-500 mb-4" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">{t("doctorConsultations.page.accessDenied.title")}</h2>
          <p className="text-slate-500 mb-6">{t("doctorConsultations.page.accessDenied.description")}</p>
          <Button onClick={() => navigate("/app/general/dashboard")}>{t("doctorConsultations.page.accessDenied.backHome")}</Button>
        </PageBody>
      </Page>
    )
  }

  return (
    <Page>
      <PageHeader
        icon={<Stethoscope className="w-5 h-5" />}
        title={t("doctorConsultations.page.title")}
        description={t("doctorConsultations.page.description")}
      />

      <PageBody>
        <LifestyleStripBanner
          art="doctorFamilyCare"
          tone="cyan"
          eyebrow={t("common:lifestyle.banners.doctorSessions.eyebrow")}
          title={t("common:lifestyle.banners.doctorSessions.title")}
          description={t("common:lifestyle.banners.doctorSessions.description")}
        />

        {/* 1. Doctor Dispatch Status Card */}
        <DoctorDispatchHeader
          dispatchStatus={dispatchStatus}
          loading={loading}
          actionLoading={actionLoading}
          hasProfile={hasProfile}
          profileLoading={profileLoading}
          onToggleStatus={handleToggleDispatchStatus}
          onToggleStopAfterCurrentSession={handleToggleStopAfterCurrentSession}
          onRetryProfile={fetchCareProfile}
          onOpenScheduleDialog={() => setIsScheduleOpen(true)}
        />

        {/* 2. Current Offer Card if any */}
        {currentOffer && (
          <DoctorOfferCard
            offer={currentOffer}
            actionLoading={actionLoading}
            onAccept={handleAcceptOffer}
            onReject={handleRejectOffer}
            onOfferExpired={fetchDispatchAndOffer}
          />
        )}

        {/* 3. Session list: section header + table with its own pagination */}
        <section className="flex flex-col gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
              {t("doctorConsultations.page.sessionsSection.title")}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t("doctorConsultations.page.sessionsSection.description")}
            </p>
          </div>

          <DoctorSessionsTable
            sessions={sessions}
            loading={loading}
            page={page}
            size={size}
            totalElements={totalElements}
            totalPages={totalPages}
            onPageChange={(newPage) => {
              setPage(newPage)
              void loadSessions(newPage, size)
            }}
            onSizeChange={(newSize) => {
              setSize(newSize)
              setPage(1)
              void loadSessions(1, newSize)
            }}
            onRefresh={() => {
              void loadSessions(page, size)
              void fetchDispatchAndOffer()
            }}
            onViewDetail={(sessionId) => setSelectedSessionId(sessionId)}
          />
        </section>

        {selectedSessionId && (
          <DoctorSessionDetailDialog
            sessionId={selectedSessionId}
            open={!!selectedSessionId}
            onOpenChange={handleDoctorDetailOpenChange}
            onSessionRefreshed={() => {
              void loadSessions(page, size)
              void fetchDispatchAndOffer()
            }}
          />
        )}

        <DoctorScheduleDialog
          isOpen={isScheduleOpen}
          onClose={() => setIsScheduleOpen(false)}
          currentProfile={careProfile}
          onSuccess={() => {
            void fetchCareProfile()
          }}
        />
      </PageBody>
    </Page>
  )
}
