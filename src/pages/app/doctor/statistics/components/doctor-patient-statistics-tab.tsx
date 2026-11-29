import { useState, useMemo, useEffect, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import {
  Users,
  UserPlus,
  UserCheck,
  Calculator,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  AlertCircle,
  HelpCircle,
  RotateCw,
} from "lucide-react"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { PageResponse } from "@/types/base/apiResponse"
import type {
  DoctorPatientListItem,
  DoctorPatientStatisticsSummary,
} from "@/types/statistics"

import {
  type StatisticsPreset,
  getPresetDateRange,
  toStartOfDayInstant,
  nextDayOf,
} from "@/pages/app/general/statistics/utils/date-range"

import { useDoctorPatientStatistics } from "../hooks/use-doctor-patient-statistics"
import { useDoctorPatientsList } from "../hooks/use-doctor-patients-list"
import { DoctorStatisticsFilterBar } from "./doctor-statistics-filter-bar"
import { DoctorPatientDetailDialog } from "./doctor-patient-detail-dialog"

const viDateFormatter = new Intl.DateTimeFormat("vi-VN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

const STATUS_BADGE_CONFIG: Record<string, { className: string; labelKey: string }> = {
  COMPLETED: {
    className: "bg-success-50 text-success-700 border-success-200 text-[10px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.completedInPeriod",
  },
  ACTIVE: {
    className: "bg-primary-50 text-primary-700 border-primary-200 text-[10px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.activeInPeriod",
  },
  SCHEDULED: {
    className: "bg-warning-50 text-warning-700 border-warning-200 text-[10px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.scheduledInPeriod",
  },
  CANCELLED: {
    className: "bg-danger-50 text-danger-700 border-danger-200 text-[10px] font-semibold",
    labelKey: "doctorStatistics.consultations.summary.cancelledInPeriod",
  },
}

const KPI_SKELETON_KEYS = ["kpi-1", "kpi-2", "kpi-3", "kpi-4", "kpi-5"]
const ROW_SKELETON_KEYS = ["row-1", "row-2", "row-3", "row-4", "row-5"]

function formatDate(isoString?: string | null): string {
  if (!isoString) return "-"
  try {
    return viDateFormatter.format(new Date(isoString))
  } catch {
    return isoString
  }
}

function PatientStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation("health")
  const config = STATUS_BADGE_CONFIG[status]
  if (!config) return <Badge variant="outline">{status}</Badge>
  return <Badge className={config.className}>{t(config.labelKey)}</Badge>
}

interface PatientKpiCardProps {
  label: string
  tooltip?: string
  icon: ReactNode
  iconBgClass: string
  value: string
  valueClassName: string
  description: string
}

function PatientKpiCard({
  label,
  tooltip,
  icon,
  iconBgClass,
  value,
  valueClassName,
  description,
}: PatientKpiCardProps) {
  return (
    <Card className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </span>
          {tooltip && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircle className="h-3.5 w-3.5 text-slate-400 cursor-pointer" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">{tooltip}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconBgClass}`}>
          {icon}
        </div>
      </div>
      <div className="mt-3">
        <span className={`text-2xl font-bold tracking-tight ${valueClassName}`}>{value}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </Card>
  )
}

function PatientKpiGrid({
  summary,
  isLoading,
  startDateStr,
  endDateStr,
}: {
  summary: DoctorPatientStatisticsSummary | undefined
  isLoading: boolean
  startDateStr: string
  endDateStr: string
}) {
  const { t } = useTranslation("health")

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {KPI_SKELETON_KEYS.map((key) => (
          <Card key={key} className="p-5 rounded-2xl border-slate-200/80 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24 rounded-md" />
              <Skeleton className="h-8 w-8 rounded-xl" />
            </div>
            <Skeleton className="h-7 w-16 rounded-md" />
            <Skeleton className="h-3 w-32 rounded-md" />
          </Card>
        ))}
      </div>
    )
  }

  if (!summary) return null

  const cards: (PatientKpiCardProps & { id: string })[] = [
    {
      id: "totalPatients",
      label: t("doctorStatistics.patients.summary.totalPatients"),
      icon: <Users className="h-4 w-4" />,
      iconBgClass: "bg-primary-50 text-primary-600",
      value: summary.totalPatients.toLocaleString(),
      valueClassName: "text-slate-900",
      description: t("doctorStatistics.patients.summary.totalPatientsDesc"),
    },
    {
      id: "patientsInPeriod",
      label: t("doctorStatistics.patients.summary.patientsInPeriod"),
      tooltip: t("doctorStatistics.patients.summary.cohortTooltip"),
      icon: <Users className="h-4 w-4" />,
      iconBgClass: "bg-cyan-50 text-cyan-600",
      value: summary.patientsInPeriod.toLocaleString(),
      valueClassName: "text-slate-900",
      description: t("doctorStatistics.patients.summary.patientsInPeriodDesc", {
        from: startDateStr,
        to: endDateStr,
      }),
    },
    {
      id: "newPatientsInPeriod",
      label: t("doctorStatistics.patients.summary.newPatientsInPeriod"),
      icon: <UserPlus className="h-4 w-4" />,
      iconBgClass: "bg-success-50 text-success-600",
      value: summary.newPatientsInPeriod.toLocaleString(),
      valueClassName: "text-success-600",
      description: t("doctorStatistics.patients.summary.newPatientsInPeriodDesc"),
    },
    {
      id: "returningPatientsInPeriod",
      label: t("doctorStatistics.patients.summary.returningPatientsInPeriod"),
      icon: <UserCheck className="h-4 w-4" />,
      iconBgClass: "bg-cyan-50 text-cyan-600",
      value: summary.returningPatientsInPeriod.toLocaleString(),
      valueClassName: "text-cyan-700",
      description: t("doctorStatistics.patients.summary.returningPatientsInPeriodDesc"),
    },
    {
      id: "averageConsultations",
      label: t("doctorStatistics.patients.summary.averageConsultations"),
      icon: <Calculator className="h-4 w-4" />,
      iconBgClass: "bg-primary-50 text-primary-600",
      value: summary.averageConsultationsPerPatientInPeriod.toFixed(2),
      valueClassName: "text-primary-700",
      description: t("doctorStatistics.patients.summary.averageConsultationsDesc"),
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map(({ id, ...cardProps }) => (
        <PatientKpiCard key={id} {...cardProps} />
      ))}
    </div>
  )
}

function PatientTableRow({
  patient,
  onOpenDetail,
}: {
  patient: DoctorPatientListItem
  onOpenDetail: (memberId: string) => void
}) {
  const { t } = useTranslation("health")

  return (
    <tr className="hover:bg-slate-50/60 transition-colors">
      <td className="py-3 px-4">
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8 border border-slate-100 shadow-xs shrink-0">
            <AvatarImage src={patient.avatarUrl || ""} alt={patient.displayName} />
            <AvatarFallback className="bg-primary-50 text-primary-700 font-bold text-xs">
              {patient.displayName ? patient.displayName[0].toUpperCase() : "BN"}
            </AvatarFallback>
          </Avatar>
          <span className="font-semibold text-slate-900">{patient.displayName}</span>
        </div>
      </td>
      <td className="py-3 px-4 font-mono text-slate-500">{patient.memberId}</td>
      <td className="py-3 px-4 text-center font-semibold text-slate-700">
        {patient.totalConsultations}
      </td>
      <td className="py-3 px-4 text-center font-semibold text-success-600">
        {patient.completedConsultations}
      </td>
      <td className="py-3 px-4 text-slate-500 text-[11px]">
        {formatDate(patient.firstConsultationAt)}
      </td>
      <td className="py-3 px-4 text-slate-500 text-[11px]">
        {formatDate(patient.latestConsultationAt)}
      </td>
      <td className="py-3 px-4">
        <PatientStatusBadge status={patient.latestConsultationStatus} />
      </td>
      <td className="py-3 px-4 text-right">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onOpenDetail(patient.memberId)}
          className="h-8 px-2.5 rounded-xl text-primary-600 hover:text-primary-700 hover:bg-primary-50 text-xs font-semibold gap-1"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{t("doctorStatistics.patients.table.viewDetail")}</span>
        </Button>
      </td>
    </tr>
  )
}

function PatientsListSection({
  listData,
  isListLoading,
  listError,
  searchInput,
  page,
  onSearchChange,
  onRefetch,
  onOpenDetail,
  onPrevPage,
  onNextPage,
}: {
  listData: PageResponse<DoctorPatientListItem> | undefined
  isListLoading: boolean
  listError: unknown
  searchInput: string
  page: number
  onSearchChange: (value: string) => void
  onRefetch: () => void
  onOpenDetail: (memberId: string) => void
  onPrevPage: () => void
  onNextPage: () => void
}) {
  const { t } = useTranslation("health")
  const items = listData?.content ?? []
  const showTable = !isListLoading && !listError && items.length > 0
  const showEmpty = !isListLoading && !listError && items.length === 0

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            placeholder={t("doctorStatistics.patients.searchPlaceholder")}
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 text-xs rounded-xl border-slate-200 bg-slate-50/60 focus:bg-white"
          />
        </div>

        {listData && (
          <span className="text-xs text-slate-500 font-medium">
            {t("doctorStatistics.patients.table.pagination", {
              page: listData.page,
              totalPages: listData.totalPages || 1,
              total: listData.totalElements,
            })}
          </span>
        )}
      </div>

      {Boolean(listError) && !isListLoading && (
        <div className="p-6 text-center text-xs text-danger-700 space-y-2">
          <p>{t("doctorStatistics.error.loadFailed")}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefetch}
            className="h-8 rounded-xl text-xs"
          >
            <RotateCw className="w-3.5 h-3.5 mr-1.5" />
            {t("doctorStatistics.filter.refresh")}
          </Button>
        </div>
      )}

      {isListLoading && (
        <div className="p-4 space-y-3">
          {ROW_SKELETON_KEYS.map((key) => (
            <Skeleton key={key} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      )}

      {showEmpty && (
        <div className="py-12 text-center text-xs text-slate-500 space-y-1">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="font-medium text-slate-600">
            {t("doctorStatistics.patients.table.empty")}
          </p>
        </div>
      )}

      {showTable && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">{t("doctorStatistics.patients.table.patient")}</th>
                <th className="py-3 px-4">{t("doctorStatistics.patients.table.memberId")}</th>
                <th className="py-3 px-4 text-center">
                  {t("doctorStatistics.patients.table.totalSessions")}
                </th>
                <th className="py-3 px-4 text-center">
                  {t("doctorStatistics.patients.table.completedSessions")}
                </th>
                <th className="py-3 px-4">
                  {t("doctorStatistics.patients.table.firstConsultation")}
                </th>
                <th className="py-3 px-4">
                  {t("doctorStatistics.patients.table.latestConsultation")}
                </th>
                <th className="py-3 px-4">{t("doctorStatistics.patients.table.latestStatus")}</th>
                <th className="py-3 px-4 text-right">
                  {t("doctorStatistics.patients.table.action")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((patient) => (
                <PatientTableRow
                  key={patient.memberId}
                  patient={patient}
                  onOpenDetail={onOpenDetail}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {listData && listData.totalPages > 1 && (
        <div className="p-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            {t("doctorStatistics.detail.pageSummary", {
              page: listData.page,
              totalPages: listData.totalPages,
            })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={onPrevPage}
              className="h-8 px-3 rounded-xl border-slate-200"
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              {t("common:pagination.previous")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!listData.hasMore}
              onClick={onNextPage}
              className="h-8 px-3 rounded-xl border-slate-200"
            >
              {t("common:pagination.next")}
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export function DoctorPatientStatisticsTab() {
  const { t } = useTranslation("health")

  const [preset, setPreset] = useState<StatisticsPreset>("7d")
  const initialRange = useMemo(() => getPresetDateRange("7d"), [])
  const [startDateStr, setStartDateStr] = useState(initialRange.startDateStr)
  const [endDateStr, setEndDateStr] = useState(initialRange.endDateStr)

  const [searchInput, setSearchInput] = useState("")
  const [debouncedKeyword, setDebouncedKeyword] = useState("")
  const [page, setPage] = useState(1)
  const pageSize = 20

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchInput.trim())
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput])

  const apiRange = useMemo(
    () => ({
      from: toStartOfDayInstant(startDateStr),
      to: toStartOfDayInstant(nextDayOf(endDateStr)),
    }),
    [startDateStr, endDateStr]
  )

  const handlePresetChange = (newPreset: StatisticsPreset) => {
    setPreset(newPreset)
    setPage(1)
    if (newPreset !== "custom") {
      const range = getPresetDateRange(newPreset)
      setStartDateStr(range.startDateStr)
      setEndDateStr(range.endDateStr)
    }
  }

  const handleCustomRangeChange = (start: string, end: string) => {
    setStartDateStr(start)
    setEndDateStr(end)
    setPage(1)
  }

  const overviewQuery = useDoctorPatientStatistics(apiRange)
  const listQuery = useDoctorPatientsList({
    ...apiRange,
    keyword: debouncedKeyword,
    page,
    size: pageSize,
  })

  const handleRefresh = () => {
    overviewQuery.refetch()
    listQuery.refetch()
  }

  const handleOpenDetail = (memberId: string) => {
    setSelectedMemberId(memberId)
    setIsDetailOpen(true)
  }

  const handleCloseDetail = () => {
    setIsDetailOpen(false)
    setSelectedMemberId(null)
  }

  return (
    <div className="space-y-6">
      <DoctorStatisticsFilterBar
        preset={preset}
        startDateStr={startDateStr}
        endDateStr={endDateStr}
        isFetching={overviewQuery.isFetching || listQuery.isFetching}
        onPresetChange={handlePresetChange}
        onCustomRangeChange={handleCustomRangeChange}
        onRefresh={handleRefresh}
      />

      {overviewQuery.error && !overviewQuery.isLoading && (
        <div className="rounded-2xl border border-danger-200 bg-danger-50/50 p-4 text-center text-xs text-danger-800 flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4 text-danger-500" />
          <span>{t("doctorStatistics.error.loadFailed")}</span>
        </div>
      )}

      <PatientKpiGrid
        summary={overviewQuery.data?.summary}
        isLoading={overviewQuery.isLoading}
        startDateStr={startDateStr}
        endDateStr={endDateStr}
      />

      <PatientsListSection
        listData={listQuery.data}
        isListLoading={listQuery.isLoading}
        listError={listQuery.error}
        searchInput={searchInput}
        page={page}
        onSearchChange={setSearchInput}
        onRefetch={() => listQuery.refetch()}
        onOpenDetail={handleOpenDetail}
        onPrevPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => p + 1)}
      />

      <DoctorPatientDetailDialog
        memberId={selectedMemberId}
        open={isDetailOpen}
        onClose={handleCloseDetail}
      />
    </div>
  )
}
