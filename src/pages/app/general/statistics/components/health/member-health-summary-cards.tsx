import { useTranslation } from "react-i18next"
import {
  HsAfibRadarIcon,
  HsChartBarsIcon,
  HsHeartPulseIcon,
  HsScreeningCheckIcon,
} from "@/components/icons/health-icons"
import type { MemberHealthRecordStatisticsSummary } from "@/types/statistics"
import {
  MemberSummaryCardGrid,
  type MemberSummaryCardItem,
} from "../member-summary-card-grid"

interface MemberHealthSummaryCardsProps {
  summary: MemberHealthRecordStatisticsSummary
  startDateStr: string
  endDateStr: string
}

function formatDateTime(isoString: string | null): string | null {
  if (!isoString) return null
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return null
    const day = String(d.getDate()).padStart(2, "0")
    const month = String(d.getMonth() + 1).padStart(2, "0")
    const year = d.getFullYear()
    const hours = String(d.getHours()).padStart(2, "0")
    const minutes = String(d.getMinutes()).padStart(2, "0")
    return `${day}/${month}/${year} ${hours}:${minutes}`
  } catch {
    return null
  }
}

export function MemberHealthSummaryCards({
  summary,
  startDateStr,
  endDateStr,
}: MemberHealthSummaryCardsProps) {
  const { t } = useTranslation("health")

  const formattedLatestDate = formatDateTime(summary.latestRecordAt)

  const cards: MemberSummaryCardItem[] = [
    {
      id: "totalRecords",
      title: t("memberStatistics.health.summary.totalRecords"),
      value: summary.totalRecords.toLocaleString("vi-VN"),
      description: t("memberStatistics.health.summary.totalRecordsDesc"),
      icon: HsAfibRadarIcon,
      iconColor: "text-primary-600 bg-primary-50 ring-1 ring-primary-200/80",
      topBar: "from-primary-600 to-cyan-500",
      accentBorder: "border-slate-200/90 hover:border-primary-200",
      tooltip: null,
    },
    {
      id: "recordsInPeriod",
      title: t("memberStatistics.health.summary.recordsInPeriod"),
      value: summary.recordsInPeriod.toLocaleString("vi-VN"),
      description: t("memberStatistics.health.summary.recordsInPeriodDesc", {
        from: startDateStr,
        to: endDateStr,
      }),
      icon: HsChartBarsIcon,
      iconColor: "text-cyan-700 bg-cyan-50 ring-1 ring-cyan-200/80",
      topBar: "from-cyan-600 to-cyan-400",
      accentBorder: "border-slate-200/90 hover:border-cyan-200",
      tooltip: null,
    },
    {
      id: "completedInPeriod",
      title: t("memberStatistics.health.summary.completedInPeriod"),
      value: summary.completedInPeriod.toLocaleString("vi-VN"),
      description:
        summary.failedInPeriod > 0
          ? t("memberStatistics.health.summary.failedInPeriodWarning", {
              count: summary.failedInPeriod,
            })
          : t("memberStatistics.health.summary.completedInPeriodDesc"),
      icon: HsScreeningCheckIcon,
      iconColor: "text-success-700 bg-success-50 ring-1 ring-success-200/80",
      topBar: "from-success-600 to-success-400",
      accentBorder: "border-slate-200/90 hover:border-success-200",
      tooltip: t("memberStatistics.health.summary.cohortTooltip"),
    },
    {
      id: "afDetectedOrSuspectedInPeriod",
      title: t("memberStatistics.health.summary.afDetectedOrSuspectedInPeriod"),
      value: summary.afDetectedOrSuspectedInPeriod.toLocaleString("vi-VN"),
      description: formattedLatestDate
        ? t("memberStatistics.health.summary.latestRecordAt", {
            date: formattedLatestDate,
          })
        : t("memberStatistics.health.summary.noRecordsYet"),
      icon: HsHeartPulseIcon,
      iconColor: summary.afDetectedOrSuspectedInPeriod > 0 ? "text-danger-600 bg-danger-50 ring-1 ring-danger-200/80" : "text-slate-600 bg-slate-100 ring-1 ring-slate-200/80",
      topBar: summary.afDetectedOrSuspectedInPeriod > 0 ? "from-danger-600 to-danger-400" : "from-slate-400 to-slate-300",
      accentBorder: summary.afDetectedOrSuspectedInPeriod > 0 ? "border-danger-200 hover:border-danger-300" : "border-slate-200/90",
      tooltip: t("memberStatistics.health.summary.cohortTooltip"),
    },
  ]

  return (
    <MemberSummaryCardGrid
      cards={cards}
      cardClassName="shadow-card transition-[transform,border-color,box-shadow] hover:-translate-y-0.5"
    />
  )
}
