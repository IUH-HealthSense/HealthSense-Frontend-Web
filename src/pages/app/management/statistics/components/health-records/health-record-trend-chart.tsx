import { useTranslation } from "react-i18next"
import type { StatisticsCountBucket, StatisticsGroupBy } from "@/types/statistics"
import { ManagementCountTrendCard } from "../registration-trend-chart"

interface HealthRecordTrendChartProps {
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
}

export function HealthRecordTrendChart({
  data,
  groupBy,
}: HealthRecordTrendChartProps) {
  const { t } = useTranslation("management")

  return (
    <ManagementCountTrendCard
      title={t("statistics.healthRecords.trend.title")}
      description={t("statistics.healthRecords.trend.description")}
      emptyMessage={t("statistics.healthRecords.trend.empty")}
      countLabel={t("statistics.healthRecords.trend.countLabel")}
      fromLabel={t("statistics.filter.from")}
      data={data}
      groupBy={groupBy}
      formatWeek={(date) => t("statistics.filter.weekFrom", { date })}
      gradientId="colorHealthRecords"
      strokeColor="#10b981"
      badgeClassName="bg-success-50 text-success-700 border-success-100"
      badgeValueClassName="text-success-800"
    />
  )
}
