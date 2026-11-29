import { useTranslation } from "react-i18next"
import type { StatisticsCountBucket, StatisticsGroupBy } from "@/types/statistics"
import { MemberCountTrendCard } from "../consultations/member-consultation-trend-chart"

interface MemberHealthTrendChartProps {
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
}

export function MemberHealthTrendChart({
  data,
  groupBy,
}: MemberHealthTrendChartProps) {
  const { t } = useTranslation("health")

  return (
    <MemberCountTrendCard
      title={t("memberStatistics.health.trend.title")}
      description={t("memberStatistics.health.trend.description")}
      emptyMessage={t("memberStatistics.health.trend.empty")}
      countLabel={t("memberStatistics.health.trend.countLabel")}
      data={data}
      groupBy={groupBy}
      formatWeek={(date) => t("memberStatistics.filter.weekFrom", { date })}
      gradientId="colorMemberHealth"
      strokeColor="#10b981"
      badgeClassName="bg-success-50 text-success-700 border-success-100"
      badgeValueClassName="text-success-800"
    />
  )
}
