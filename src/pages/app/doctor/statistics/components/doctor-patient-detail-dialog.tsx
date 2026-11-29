import { useState, useEffect } from "react"
import { useTranslation } from "react-i18next"
import { isAxiosError } from "axios"
import { Link } from "react-router-dom"
import {
  User,
  Phone,
  Mail,
  Calendar,
  MapPin,
  ShieldCheck,
  MessagesSquare,
  FileText,
  Activity,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
} from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { PageResponse } from "@/types/base/apiResponse"
import type {
  DoctorPatientConsultation,
  DoctorPatientDetail,
  DoctorPatientHealthRecord,
  DoctorPatientMedicalHistory,
} from "@/types/statistics"

import {
  useDoctorPatientDetail,
  useDoctorPatientConsultations,
  useDoctorPatientMedicalHistory,
  useDoctorPatientHealthRecords,
} from "../hooks/use-doctor-patient-detail"

interface DoctorPatientDetailDialogProps {
  memberId: string | null
  open: boolean
  onClose: () => void
}

type DetailSubTab = "consultations" | "medicalHistory" | "healthRecords"

const viDateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})

const CONSULTATION_STATUS_BADGE: Record<string, { className: string; labelKey: string }> = {
  COMPLETED: {
    className: "bg-success-50 text-success-700 border-success-200 text-[11px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.completedInPeriod",
  },
  ACTIVE: {
    className: "bg-primary-50 text-primary-700 border-primary-200 text-[11px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.activeInPeriod",
  },
  SCHEDULED: {
    className: "bg-warning-50 text-warning-700 border-warning-200 text-[11px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.scheduledInPeriod",
  },
  CANCELLED: {
    className: "bg-danger-50 text-danger-700 border-danger-200 text-[11px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.cancelledInPeriod",
  },
}

const CLOSURE_STATUS_KEYS: Record<string, string> = {
  SUMMARY_FINALIZED: "doctorStatistics.detail.closureStatuses.SUMMARY_FINALIZED",
  SUMMARY_PENDING: "doctorStatistics.detail.closureStatuses.SUMMARY_PENDING",
  SUMMARY_OVERDUE: "doctorStatistics.detail.closureStatuses.SUMMARY_OVERDUE",
}

const AUTH_SOURCE_KEYS: Record<string, string> = {
  INITIAL_SHARED: "doctorStatistics.detail.healthRecordsTab.sources.INITIAL_SHARED",
  SHARED_DURING_CARE: "doctorStatistics.detail.healthRecordsTab.sources.SHARED_DURING_CARE",
  CREATED_DURING_CARE: "doctorStatistics.detail.healthRecordsTab.sources.CREATED_DURING_CARE",
}

const GENDER_KEYS: Record<string, string> = {
  MALE: "doctorStatistics.detail.genderMale",
  FEMALE: "doctorStatistics.detail.genderFemale",
}

const PREDICTION_BADGE_CONFIG: Record<
  string,
  { className: string; labelKey: string; includePrefix?: boolean; includeConfidence?: boolean }
> = {
  NORMAL: {
    className: "bg-success-50 text-success-700 border-success-200 text-[11px]",
    labelKey: "memberStatistics.health.results.NORMAL",
    includePrefix: true,
    includeConfidence: true,
  },
  AFIB: {
    className: "bg-danger-50 text-danger-700 border-danger-200 text-[11px]",
    labelKey: "memberStatistics.health.results.AFIB",
    includeConfidence: true,
  },
  AFIB_SUSPECTED: {
    className: "bg-warning-50 text-warning-700 border-warning-200 text-[11px]",
    labelKey: "memberStatistics.health.results.AFIB_SUSPECTED",
    includeConfidence: true,
  },
  UNCERTAIN: {
    className: "bg-slate-100 text-slate-700 border-slate-200 text-[11px]",
    labelKey: "memberStatistics.health.results.UNCERTAIN",
  },
}

const SKELETON_THREE = ["sk-1", "sk-2", "sk-3"]
const SKELETON_TWO = ["sk-1", "sk-2"]

function calculateAge(dateOfBirthStr?: string | null): number | null {
  if (!dateOfBirthStr) return null
  const dob = new Date(dateOfBirthStr)
  if (isNaN(dob.getTime())) return null
  const today = new Date()
  let age = today.getFullYear() - dob.getFullYear()
  const m = today.getMonth() - dob.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--
  }
  return age >= 0 ? age : null
}

function formatDate(isoString?: string | null): string {
  if (!isoString) return "-"
  try {
    return viDateTimeFormatter.format(new Date(isoString))
  } catch {
    return isoString
  }
}

function hasForbiddenError(errors: unknown[]): boolean {
  return errors.some((err) => isAxiosError(err) && err.response?.status === 403)
}

function ConsultationStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("health")
  const config = CONSULTATION_STATUS_BADGE[status]
  if (!config) return <Badge variant="outline">{status}</Badge>
  return <Badge className={config.className}>{t(config.labelKey)}</Badge>
}

function PredictionBadge({
  label,
  confidence,
}: {
  label: string | null
  confidence: number | null
}) {
  const { t } = useTranslation("health")
  const config = label ? PREDICTION_BADGE_CONFIG[label] : undefined
  if (!config) return <span className="text-slate-400 text-xs">-</span>
  const confText = config.includeConfidence && confidence ? ` (${Math.round(confidence * 100)}%)` : ""
  return (
    <Badge className={config.className}>
      {config.includePrefix && `${t("doctorStatistics.detail.healthRecordsTab.predictionLabel")}: `}
      {t(config.labelKey)}
      {confText}
    </Badge>
  )
}

function DetailTabPagination({
  page,
  totalPages,
  hasMore,
  currentPage,
  onPrev,
  onNext,
}: {
  page: number
  totalPages: number
  hasMore: boolean
  currentPage: number
  onPrev: () => void
  onNext: () => void
}) {
  const { t } = useTranslation("health")
  if (totalPages <= 1) return null

  return (
    <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
      <span>
        {t("doctorStatistics.detail.pageSummary", { page, totalPages })}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={onPrev}
          className="h-7 px-2 rounded-lg"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!hasMore}
          onClick={onNext}
          className="h-7 px-2 rounded-lg"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

function PatientOverviewCard({
  patient,
  isLoading,
}: {
  patient: DoctorPatientDetail | undefined
  isLoading: boolean
}) {
  const { t } = useTranslation("health")

  if (isLoading) {
    return (
      <div className="flex items-center gap-4 p-4 rounded-xl border border-slate-200 bg-white">
        <Skeleton className="w-16 h-16 rounded-full" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
    )
  }

  if (!patient) return null

  const age = calculateAge(patient.dateOfBirth)
  const notProvided = t("doctorStatistics.detail.notProvided")
  const genderKey = patient.gender
    ? GENDER_KEYS[patient.gender] ?? "doctorStatistics.detail.genderOther"
    : null
  const infoItems = [
    { id: "phone", icon: Phone, text: patient.phone || notProvided, truncate: true },
    { id: "email", icon: Mail, text: patient.email || notProvided, truncate: true },
    { id: "dob", icon: Calendar, text: patient.dateOfBirth || notProvided, truncate: false },
    { id: "address", icon: MapPin, text: patient.address || notProvided, truncate: true },
    {
      id: "insurance",
      icon: ShieldCheck,
      text: `${t("doctorStatistics.detail.insurance")}: ${patient.healthInsuranceNumber || notProvided}`,
      truncate: false,
    },
  ]

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Avatar className="h-14 w-14 border border-slate-100 shadow-xs">
            <AvatarImage src={patient.avatarUrl || ""} alt={patient.displayName} />
            <AvatarFallback className="bg-primary-50 text-primary-700 font-bold text-lg">
              {patient.displayName ? patient.displayName[0].toUpperCase() : "BN"}
            </AvatarFallback>
          </Avatar>
          <div>
            <h3 className="text-base font-bold text-slate-900">{patient.displayName}</h3>
            <p className="text-xs text-slate-500 font-mono">
              {t("doctorStatistics.detail.personalInfo")}: {patient.memberId}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {genderKey && (
            <Badge variant="outline" className="text-xs font-medium">
              {t(genderKey)}
            </Badge>
          )}
          {age !== null && (
            <Badge variant="secondary" className="text-xs font-semibold">
              {t("doctorStatistics.detail.age", { age })}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
        {infoItems.map(({ id, icon: Icon, text, truncate }) => (
          <div key={id} className="flex items-center gap-2">
            <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className={truncate ? "truncate" : undefined}>{text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function PatientConsultationsTab({
  data,
  isLoading,
  page,
  onPageChange,
}: {
  data: PageResponse<DoctorPatientConsultation> | undefined
  isLoading: boolean
  page: number
  onPageChange: (updater: (prev: number) => number) => void
}) {
  const { t } = useTranslation("health")
  const items = data?.content ?? []

  return (
    <div className="space-y-3">
      {isLoading && (
        <div className="space-y-2">
          {SKELETON_THREE.map((key) => (
            <Skeleton key={key} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <div className="text-center py-8 text-xs text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
          {t("doctorStatistics.detail.consultationsTab.empty")}
        </div>
      )}

      {!isLoading &&
        items.map((session) => (
          <div
            key={session.sessionId}
            className="p-4 rounded-xl border border-slate-200/80 bg-white hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-slate-900">#{session.sessionId}</span>
                <ConsultationStatusBadge status={session.status} />
                {session.summaryClosureStatus && (
                  <Badge variant="outline" className="text-[10px] text-slate-600">
                    {t(
                      CLOSURE_STATUS_KEYS[session.summaryClosureStatus] ??
                        "doctorStatistics.detail.closureStatuses.ESCALATED"
                    )}
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 text-[11px]">
                <span>
                  {t("doctorStatistics.detail.consultationsTab.activatedAt")}:{" "}
                  {formatDate(session.activatedAt)}
                </span>
                {session.completedAt && (
                  <span>
                    {t("doctorStatistics.detail.consultationsTab.completedAt")}:{" "}
                    {formatDate(session.completedAt)}
                  </span>
                )}
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              asChild
              className="rounded-xl border-slate-200 text-xs h-8 gap-1.5 text-primary-700 hover:text-primary-800"
            >
              <Link to={`/app/management/doctor/consultations/${session.sessionId}`}>
                <span>{t("doctorStatistics.detail.consultationsTab.openWorkspace")}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </Button>
          </div>
        ))}

      {data && (
        <DetailTabPagination
          page={data.page}
          totalPages={data.totalPages}
          hasMore={data.hasMore}
          currentPage={page}
          onPrev={() => onPageChange((p) => Math.max(1, p - 1))}
          onNext={() => onPageChange((p) => p + 1)}
        />
      )}
    </div>
  )
}

function MedicalHistoryEntry({ history }: { history: DoctorPatientMedicalHistory }) {
  const { t } = useTranslation("health")
  const textSections = [
    { id: "summary", labelKey: "doctorStatistics.detail.medicalHistoryTab.summary", value: history.summary },
    { id: "observations", labelKey: "doctorStatistics.detail.medicalHistoryTab.observations", value: history.observations },
    { id: "recommendations", labelKey: "doctorStatistics.detail.medicalHistoryTab.recommendations", value: history.recommendations },
  ].filter((section) => Boolean(section.value))

  return (
    <div className="p-5 rounded-2xl border border-slate-200/90 bg-white space-y-3 text-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">#{history.summaryId}</span>
          <span className="text-slate-400 font-mono text-[11px]">
            ({t("doctorStatistics.detail.medicalHistoryTab.sessionLabel", {
              sessionId: history.sessionId,
            })})
          </span>
        </div>
        <span className="text-slate-500 text-[11px] flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400" />
          {formatDate(history.finalizedAt)}
        </span>
      </div>

      {textSections.map((section) => (
        <div key={section.id}>
          <span className="font-semibold text-slate-700">{t(section.labelKey)}:</span>
          <p className="mt-0.5 text-slate-600 leading-relaxed">{section.value}</p>
        </div>
      ))}

      {history.followUpRecommendation && (
        <div className="rounded-xl bg-primary-50/50 border border-primary-100 p-2.5 text-primary-900">
          <span className="font-semibold">
            {t("doctorStatistics.detail.medicalHistoryTab.followUp")}:{" "}
          </span>
          <span>{history.followUpRecommendation}</span>
        </div>
      )}

      {history.referencedHealthRecordIds?.length > 0 && (
        <div className="pt-1 text-[11px] text-slate-400">
          {t("doctorStatistics.detail.medicalHistoryTab.referencedRecords", {
            count: history.referencedHealthRecordIds.length,
          })}
        </div>
      )}
    </div>
  )
}

function PatientMedicalHistoryTab({
  data,
  isLoading,
  page,
  onPageChange,
}: {
  data: PageResponse<DoctorPatientMedicalHistory> | undefined
  isLoading: boolean
  page: number
  onPageChange: (updater: (prev: number) => number) => void
}) {
  const { t } = useTranslation("health")
  const items = data?.content ?? []

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="space-y-3">
          {SKELETON_TWO.map((key) => (
            <Skeleton key={key} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <div className="text-center py-8 text-xs text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
          {t("doctorStatistics.detail.medicalHistoryTab.empty")}
        </div>
      )}

      {!isLoading &&
        items.map((history) => <MedicalHistoryEntry key={history.summaryId} history={history} />)}

      {data && (
        <DetailTabPagination
          page={data.page}
          totalPages={data.totalPages}
          hasMore={data.hasMore}
          currentPage={page}
          onPrev={() => onPageChange((p) => Math.max(1, p - 1))}
          onNext={() => onPageChange((p) => p + 1)}
        />
      )}
    </div>
  )
}

function PatientHealthRecordsTab({
  data,
  isLoading,
  page,
  onPageChange,
}: {
  data: PageResponse<DoctorPatientHealthRecord> | undefined
  isLoading: boolean
  page: number
  onPageChange: (updater: (prev: number) => number) => void
}) {
  const { t } = useTranslation("health")
  const items = data?.content ?? []

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-warning-50/70 border border-warning-200 p-3 text-[11px] text-warning-800 flex items-start gap-2">
        <Sparkles className="w-4 h-4 text-warning-600 shrink-0 mt-0.5" />
        <span>{t("doctorStatistics.detail.healthRecordsTab.disclaimer")}</span>
      </div>

      {isLoading && (
        <div className="space-y-2">
          {SKELETON_THREE.map((key) => (
            <Skeleton key={key} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <div className="text-center py-8 text-xs text-slate-500 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
          {t("doctorStatistics.detail.healthRecordsTab.empty")}
        </div>
      )}

      {!isLoading &&
        items.map((record) => (
          <div
            key={record.recordId}
            className="p-4 rounded-xl border border-slate-200/80 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900">{record.fileName}</span>
                <PredictionBadge label={record.predictionLabel} confidence={record.confidence} />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-500 text-[11px]">
                <span>
                  {t("doctorStatistics.detail.healthRecordsTab.recordedAt")}:{" "}
                  {formatDate(record.recordedAt)}
                </span>
                <span>
                  {t("doctorStatistics.detail.healthRecordsTab.source")}:{" "}
                  {t(
                    AUTH_SOURCE_KEYS[record.authorizationSource] ??
                      "doctorStatistics.detail.healthRecordsTab.sources.CREATED_DURING_CARE"
                  )}
                </span>
              </div>
            </div>

            <Badge variant="outline" className="text-[10px] text-slate-500 self-start sm:self-auto">
              #{record.recordId}
            </Badge>
          </div>
        ))}

      {data && (
        <DetailTabPagination
          page={data.page}
          totalPages={data.totalPages}
          hasMore={data.hasMore}
          currentPage={page}
          onPrev={() => onPageChange((p) => Math.max(1, p - 1))}
          onNext={() => onPageChange((p) => p + 1)}
        />
      )}
    </div>
  )
}

export function DoctorPatientDetailDialog({
  memberId,
  open,
  onClose,
}: DoctorPatientDetailDialogProps) {
  const { t } = useTranslation("health")
  const [activeSubTab, setActiveSubTab] = useState<DetailSubTab>("consultations")
  const [consultationPage, setConsultationPage] = useState(1)
  const [medicalHistoryPage, setMedicalHistoryPage] = useState(1)
  const [healthRecordPage, setHealthRecordPage] = useState(1)
  const [prevMemberId, setPrevMemberId] = useState(memberId)

  // Reset pagination & active sub-tab during render when memberId changes
  if (memberId !== prevMemberId) {
    setPrevMemberId(memberId)
    if (memberId) {
      setConsultationPage(1)
      setMedicalHistoryPage(1)
      setHealthRecordPage(1)
      setActiveSubTab("consultations")
    }
  }

  const isDialogActive = open && Boolean(memberId)
  const patientDetailQuery = useDoctorPatientDetail(memberId, { enabled: isDialogActive })
  const consultationsQuery = useDoctorPatientConsultations(memberId, consultationPage, 10, {
    enabled: isDialogActive && activeSubTab === "consultations",
  })
  const medicalHistoryQuery = useDoctorPatientMedicalHistory(memberId, medicalHistoryPage, 10, {
    enabled: isDialogActive && activeSubTab === "medicalHistory",
  })
  const healthRecordsQuery = useDoctorPatientHealthRecords(memberId, healthRecordPage, 10, {
    enabled: isDialogActive && activeSubTab === "healthRecords",
  })

  // Handle 403 Access Denied: auto-close dialog and safeguard sensitive state
  useEffect(() => {
    if (
      hasForbiddenError([
        patientDetailQuery.error,
        consultationsQuery.error,
        medicalHistoryQuery.error,
        healthRecordsQuery.error,
      ])
    ) {
      onClose()
    }
  }, [
    patientDetailQuery.error,
    consultationsQuery.error,
    medicalHistoryQuery.error,
    healthRecordsQuery.error,
    onClose,
  ])

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden rounded-2xl max-h-[92vh] flex flex-col">
        <DialogHeader className="p-6 pb-4 border-b border-slate-100 bg-slate-50/50">
          <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <User className="w-5 h-5 text-primary-600" />
            <span>{t("doctorStatistics.detail.title")}</span>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="flex-1 p-6 space-y-6">
          <PatientOverviewCard
            patient={patientDetailQuery.data}
            isLoading={patientDetailQuery.isLoading}
          />

          <Tabs
            value={activeSubTab}
            onValueChange={(v) => setActiveSubTab(v as DetailSubTab)}
            className="w-full space-y-4 pt-2"
          >
            <TabsList className="grid grid-cols-3 w-full max-w-lg p-1 bg-slate-100 rounded-xl">
              <TabsTrigger
                value="consultations"
                className="rounded-lg py-2 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 gap-1.5"
              >
                <MessagesSquare className="w-3.5 h-3.5 text-cyan-600" />
                <span>{t("doctorStatistics.detail.tabs.consultations")}</span>
              </TabsTrigger>
              <TabsTrigger
                value="medicalHistory"
                className="rounded-lg py-2 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-primary-600" />
                <span>{t("doctorStatistics.detail.tabs.medicalHistory")}</span>
              </TabsTrigger>
              <TabsTrigger
                value="healthRecords"
                className="rounded-lg py-2 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 gap-1.5"
              >
                <Activity className="w-3.5 h-3.5 text-success-600" />
                <span>{t("doctorStatistics.detail.tabs.healthRecords")}</span>
              </TabsTrigger>
            </TabsList>

            {activeSubTab === "consultations" && (
              <PatientConsultationsTab
                data={consultationsQuery.data}
                isLoading={consultationsQuery.isLoading}
                page={consultationPage}
                onPageChange={setConsultationPage}
              />
            )}

            {activeSubTab === "medicalHistory" && (
              <PatientMedicalHistoryTab
                data={medicalHistoryQuery.data}
                isLoading={medicalHistoryQuery.isLoading}
                page={medicalHistoryPage}
                onPageChange={setMedicalHistoryPage}
              />
            )}

            {activeSubTab === "healthRecords" && (
              <PatientHealthRecordsTab
                data={healthRecordsQuery.data}
                isLoading={healthRecordsQuery.isLoading}
                page={healthRecordPage}
                onPageChange={setHealthRecordPage}
              />
            )}
          </Tabs>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
