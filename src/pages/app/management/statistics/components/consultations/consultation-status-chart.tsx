import { useTranslation } from "react-i18next"
import type { CategoryCount, StatisticsConsultationStatus } from "@/types/statistics"
import {
  DistributionDonutCard,
  type DistributionSlice,
} from "../status-distribution-chart"

interface ConsultationStatusChartProps {
  data: CategoryCount<StatisticsConsultationStatus>[]
}

const CONSULTATION_STATUS_COLORS: Record<StatisticsConsultationStatus, string> = {
  SCHEDULED: "#06b6d4",
  ACTIVE: "#3b82f6",
  COMPLETED: "#10b981",
  CANCELLED: "#ef4444",
}

export function ConsultationStatusChart({
  data,
}: ConsultationStatusChartProps) {
  const { t } = useTranslation("management")

  const totalSessions = data.reduce((sum, item) => sum + item.count, 0)

  // Map status strictly by KEY
  const chartData: DistributionSlice[] = data.map((item) => {
    const label = t(`statistics.consultations.statuses.${item.key}`, {
      defaultValue: item.key,
    })
    const color = CONSULTATION_STATUS_COLORS[item.key] || "#94a3b8"
    // Safe percentage calculation: 0 if totalSessions === 0 to avoid NaN
    const percentNum =
      totalSessions > 0 ? (item.count / totalSessions) * 100 : 0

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
      title={t("statistics.consultations.statusDistribution.title")}
      description={t("statistics.consultations.statusDistribution.description")}
      emptyMessage={t("statistics.consultations.statusDistribution.empty")}
      total={totalSessions}
      items={chartData}
    />
  )
}
