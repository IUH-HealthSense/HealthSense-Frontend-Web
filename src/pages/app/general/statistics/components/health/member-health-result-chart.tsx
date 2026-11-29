import { useTranslation } from "react-i18next"
import { AlertTriangle } from "lucide-react"
import type { CategoryCount, StatisticsPredictionLabel } from "@/types/statistics"
import {
  MemberDonutChartCard,
  type MemberDonutSlice,
} from "../consultations/member-consultation-status-chart"

interface MemberHealthResultChartProps {
  data: CategoryCount<StatisticsPredictionLabel>[]
}

const PREDICTION_COLORS: Record<StatisticsPredictionLabel, string> = {
  NORMAL: "#10b981",
  AFIB: "#ef4444",
  AFIB_SUSPECTED: "#f59e0b",
  UNCERTAIN: "#94a3b8",
}

export function MemberHealthResultChart({
  data,
}: MemberHealthResultChartProps) {
  const { t } = useTranslation("health")

  const filteredData = data.filter(
    (item) => item.key !== "UNCERTAIN" && item.key !== "AFIB_SUSPECTED"
  )
  const totalResults = filteredData.reduce((sum, item) => sum + item.count, 0)

  // Map results strictly by KEY
  const chartData: MemberDonutSlice[] = filteredData.map((item) => {
    const label = t(`memberStatistics.health.results.${item.key}`, {
      defaultValue: item.key,
    })
    const color = PREDICTION_COLORS[item.key] || "#94a3b8"
    const percentNum = totalResults > 0 ? (item.count / totalResults) * 100 : 0

    return {
      key: item.key,
      name: label,
      value: item.count,
      color,
      percentStr: percentNum.toFixed(1),
    }
  })

  return (
    <MemberDonutChartCard
      title={t("memberStatistics.health.resultDistribution.title")}
      description={t("memberStatistics.health.resultDistribution.description")}
      emptyMessage={t("memberStatistics.health.resultDistribution.empty")}
      total={totalResults}
      items={chartData}
      footer={
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-500 border border-slate-100">
          <AlertTriangle className="w-3.5 h-3.5 text-warning-500 shrink-0 mt-0.5" />
          <span>{t("memberStatistics.health.resultDistribution.disclaimer")}</span>
        </div>
      }
    />
  )
}
