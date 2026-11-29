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

import {
  fetchDispatchSnapshot,
  fetchEnrichedDoctorSessions,
  readConsultationError,
} from "./doctor-sessions-data"

function useDoctorSessionsList(isDoctor: boolean) {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<DoctorConsultationSessionResponse[]>([])
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(10)
  const [totalElements, setTotalElements] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const loadSessions = useCallback(
    async (pageNum: number, pageSize = size) => {
      if (!isDoctor) return
      try {
        setLoading(true)
        const result = await fetchEnrichedDoctorSessions(pageNum, pageSize)
        setSessions(result.sessions)
        setTotalElements(result.totalElements)
        setTotalPages(result.totalPages)
        setPage(result.page)
      } catch (error: unknown) {
        const err = error as { response?: { status?: number } }
        const description =
          err?.response?.status === 403
            ? i18n.t("management:doctorConsultations.page.toast.noDoctorAccess")
            : readConsultationError(
                error,
                i18n.t("management:doctorConsultations.page.toast.loadSessionsError")
              )
        toast({ variant: "destructive", description })
      } finally {
        setLoading(false)
      }
    },
    [isDoctor, size, toast]
  )

  return {
    loading,
    sessions,
    page,
    size,
    totalElements,
    totalPages,
    setPage,
    setSize,
    loadSessions,
  }
}

function useDoctorDispatchControl(
  isDoctor: boolean,
  size: number,
  loadSessions: (pageNum: number, pageSize?: number) => Promise<void>
) {
  const { t } = useTranslation("management")
  const { toast } = useToast()

  const [actionLoading, setActionLoading] = useState(false)
  const [dispatchStatus, setDispatchStatus] = useState<DoctorDispatchStatusResponse | null>(null)
  const [currentOffer, setCurrentOffer] = useState<DoctorConsultationOfferResponse | null>(null)
  const [careProfile, setCareProfile] = useState<DoctorCareProfileResponse | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [hasProfile, setHasProfile] = useState(false)

  const isPollingRef = useRef(false)
  const lastBusySessionIdRef = useRef<number | string | null>(null)
  const loadSessionsRef = useRef(loadSessions)
  useEffect(() => {
    loadSessionsRef.current = loadSessions
  }, [loadSessions])

  const fetchCareProfile = useCallback(async () => {
    if (!isDoctor) return
    try {
      setProfileLoading(true)
      const res = await consultationApi.getMyDoctorCareProfile()
      setCareProfile(res.data)
      setHasProfile(true)
    } catch (err: unknown) {
      const error = err as { response?: { status?: number; data?: { code?: number } } }
      const isMissing = error.response?.data?.code === 4013 || error.response?.status === 404
      setHasProfile(false)
      if (isMissing) {
        setCareProfile(null)
        setDispatchStatus(null)
        setCurrentOffer(null)
      } else {
        toast({
          variant: "destructive",
          description: readConsultationError(
            err,
            i18n.t("management:doctorConsultations.page.toast.loadCareProfileError")
          ),
        })
      }
    } finally {
      setProfileLoading(false)
    }
  }, [isDoctor, toast])

  const fetchDispatchAndOffer = useCallback(async () => {
    if (!isDoctor || !hasProfile) return
    try {
      const snapshot = await fetchDispatchSnapshot()
      setDispatchStatus(snapshot.status)
      if (snapshot.offerResolved) {
        setCurrentOffer(snapshot.offer)
      }

      const busyId =
        snapshot.status.dispatchStatus === "BUSY" ? snapshot.status.busySessionId : null
      if (busyId && lastBusySessionIdRef.current !== busyId) {
        lastBusySessionIdRef.current = busyId
        void loadSessionsRef.current(1, size)
      } else if (!busyId) {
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

  const fetchCareProfileRef = useRef(fetchCareProfile)
  useEffect(() => {
    fetchCareProfileRef.current = fetchCareProfile
  }, [fetchCareProfile])

  const fetchDispatchAndOfferRef = useRef(fetchDispatchAndOffer)
  useEffect(() => {
    fetchDispatchAndOfferRef.current = fetchDispatchAndOffer
  }, [fetchDispatchAndOffer])

  useEffect(() => {
    if (isDoctor) {
      void loadSessionsRef.current(1, size)
      void fetchCareProfileRef.current()
    }
  }, [isDoctor, size])

  useEffect(() => {
    if (!isDoctor || !hasProfile) return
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
      toast({
        variant: "destructive",
        description: readConsultationError(
          error,
          t("doctorConsultations.page.toast.updateDispatchStatusError")
        ),
      })
    } finally {
      setActionLoading(false)
    }
  }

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
      toast({
        variant: "destructive",
        description: readConsultationError(
          error,
          t("doctorConsultations.page.toast.updatePreferencesError")
        ),
      })
    }
  }

  const handleOfferDecision = async (offerId: string, decision: "accept" | "reject") => {
    try {
      setActionLoading(true)
      if (decision === "accept") {
        const res = await consultationApi.acceptDoctorOffer(offerId)
        setCurrentOffer(res.data)
        toast({ variant: "default", description: t("doctorConsultations.page.toast.offerAccepted") })
      } else {
        await consultationApi.rejectDoctorOffer(offerId)
        setCurrentOffer(null)
        toast({ variant: "default", description: t("doctorConsultations.page.toast.offerRejected") })
      }
      await fetchDispatchAndOffer()
    } catch (error) {
      const fallbackKey =
        decision === "accept"
          ? "doctorConsultations.page.toast.acceptOfferError"
          : "doctorConsultations.page.toast.rejectOfferError"
      toast({ variant: "destructive", description: readConsultationError(error, t(fallbackKey)) })
      await fetchDispatchAndOffer()
    } finally {
      setActionLoading(false)
    }
  }

  return {
    actionLoading,
    dispatchStatus,
    currentOffer,
    careProfile,
    profileLoading,
    hasProfile,
    fetchCareProfile,
    fetchDispatchAndOffer,
    handleToggleDispatchStatus,
    handleToggleStopAfterCurrentSession,
    handleAcceptOffer: (offerId: string) => handleOfferDecision(offerId, "accept"),
    handleRejectOffer: (offerId: string) => handleOfferDecision(offerId, "reject"),
  }
}

function DoctorAccessDeniedView({ onBackHome }: { onBackHome: () => void }) {
  const { t } = useTranslation("management")

  return (
    <Page>
      <PageBody className="items-center justify-center text-center gap-0 py-20">
        <ShieldAlert className="h-12 w-12 text-danger-500 mb-4" />
        <h2 className="text-xl font-bold text-slate-900 mb-2">
          {t("doctorConsultations.page.accessDenied.title")}
        </h2>
        <p className="text-slate-500 mb-6">
          {t("doctorConsultations.page.accessDenied.description")}
        </p>
        <Button onClick={onBackHome}>{t("doctorConsultations.page.accessDenied.backHome")}</Button>
      </PageBody>
    </Page>
  )
}

export default function DoctorSessionsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation("management")
  const { effectiveRole } = useAppShell()
  const isDoctor = effectiveRole === USER_ROLES.DOCTOR

  const [selectedSessionId, setSelectedSessionId] = useState<string | number | null>(null)
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)

  const handleDoctorDetailOpenChange = useCallback((open: boolean) => {
    if (!open) setSelectedSessionId(null)
  }, [])

  const {
    loading,
    sessions,
    page,
    size,
    totalElements,
    totalPages,
    setPage,
    setSize,
    loadSessions,
  } = useDoctorSessionsList(isDoctor)

  const dispatch = useDoctorDispatchControl(isDoctor, size, loadSessions)

  if (!isDoctor) {
    return <DoctorAccessDeniedView onBackHome={() => navigate("/app/general/dashboard")} />
  }

  const refreshAll = () => {
    void loadSessions(page, size)
    void dispatch.fetchDispatchAndOffer()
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

        <DoctorDispatchHeader
          dispatchStatus={dispatch.dispatchStatus}
          loading={loading}
          actionLoading={dispatch.actionLoading}
          hasProfile={dispatch.hasProfile}
          profileLoading={dispatch.profileLoading}
          onToggleStatus={dispatch.handleToggleDispatchStatus}
          onToggleStopAfterCurrentSession={dispatch.handleToggleStopAfterCurrentSession}
          onRetryProfile={dispatch.fetchCareProfile}
          onOpenScheduleDialog={() => setIsScheduleOpen(true)}
        />

        {dispatch.currentOffer && (
          <DoctorOfferCard
            offer={dispatch.currentOffer}
            actionLoading={dispatch.actionLoading}
            onAccept={dispatch.handleAcceptOffer}
            onReject={dispatch.handleRejectOffer}
            onOfferExpired={dispatch.fetchDispatchAndOffer}
          />
        )}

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
            onRefresh={refreshAll}
            onViewDetail={(sessionId) => setSelectedSessionId(sessionId)}
          />
        </section>

        {selectedSessionId && (
          <DoctorSessionDetailDialog
            sessionId={selectedSessionId}
            open={Boolean(selectedSessionId)}
            onOpenChange={handleDoctorDetailOpenChange}
            onSessionRefreshed={refreshAll}
          />
        )}

        <DoctorScheduleDialog
          isOpen={isScheduleOpen}
          onClose={() => setIsScheduleOpen(false)}
          currentProfile={dispatch.careProfile}
          onSuccess={() => {
            void dispatch.fetchCareProfile()
          }}
        />
      </PageBody>
    </Page>
  )
}
