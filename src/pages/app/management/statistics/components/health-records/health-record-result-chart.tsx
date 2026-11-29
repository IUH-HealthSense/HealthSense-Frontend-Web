import { useTranslation } from "react-i18next"
import type { CategoryCount, StatisticsPredictionLabel } from "@/types/statistics"
import {
  DistributionDonutCard,
  type DistributionSlice,
} from "../status-distribution-chart"

interface HealthRecordResultChartProps {
  data: CategoryCount<StatisticsPredictionLabel>[]
}

const RESULT_COLORS: Record<StatisticsPredictionLabel, string> = {
  NORMAL: "#10b981",
  AFIB: "#ef4444",
  AFIB_SUSPECTED: "#f59e0b",
  UNCERTAIN: "#94a3b8",
}

export function HealthRecordResultChart({
  data,
}: HealthRecordResultChartProps) {
  const { t } = useTranslation("management")

  const totalResults = data.reduce((sum, item) => sum + item.count, 0)

  // Map result strictly by KEY
  const chartData: DistributionSlice[] = data.map((item) => {
    const label = t(`statistics.healthRecords.resultDistribution.results.${item.key}`, {
      defaultValue: item.key,
    })
    const color = RESULT_COLORS[item.key] || "#94a3b8"
    // Safe percentage calculation: 0 if totalResults === 0 to avoid NaN
    const percentNum =
      totalResults > 0 ? (item.count / totalResults) * 100 : 0

    return {
      key: item.key,
      name: label,
      value: item.count,
      color,
      percentStr: percentNum.toFixed(1),
    }
  })

  return (
    <DistributionDonutCard
      title={t("statistics.healthRecords.resultDistribution.title")}
      description={t("statistics.healthRecords.resultDistribution.description")}
      emptyMessage={t("statistics.healthRecords.resultDistribution.empty")}
      total={totalResults}
      items={chartData}
    />
  )
}
