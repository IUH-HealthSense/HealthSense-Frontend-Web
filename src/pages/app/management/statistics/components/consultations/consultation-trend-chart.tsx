import { useTranslation } from "react-i18next"
import type { StatisticsCountBucket, StatisticsGroupBy } from "@/types/statistics"
import { ManagementCountTrendCard } from "../registration-trend-chart"

interface ConsultationTrendChartProps {
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
}

export function ConsultationTrendChart({
  data,
  groupBy,
}: ConsultationTrendChartProps) {
  const { t } = useTranslation("management")

  return (
    <ManagementCountTrendCard
      title={t("statistics.consultations.trend.title")}
      description={t("statistics.consultations.trend.description")}
      emptyMessage={t("statistics.consultations.trend.empty")}
      countLabel={t("statistics.consultations.trend.countLabel")}
      fromLabel={t("statistics.filter.from")}
      data={data}
      groupBy={groupBy}
      formatWeek={(date) => t("statistics.filter.weekFrom", { date })}
      gradientId="colorConsultations"
      strokeColor="#0284c7"
      badgeClassName="bg-cyan-50 text-cyan-700 border-cyan-100"
      badgeValueClassName="text-cyan-800"
    />
  )
}
