import { useTranslation } from "react-i18next"
import { useRecharts } from "@/hooks/use-recharts"
import type { StatisticsCountBucket, StatisticsGroupBy } from "@/types/statistics"

interface MemberCountTrendCardProps {
  title: string
  description: string
  emptyMessage: string
  countLabel: string
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
  formatWeek: (date: string) => string
  gradientId: string
  strokeColor: string
  badgeClassName: string
  badgeValueClassName: string
}

function formatMemberBucketLabel(
  bucketStart: string,
  groupBy: StatisticsGroupBy,
  formatWeek: (date: string) => string
): string {
  const parts = bucketStart.split("-")
  if (parts.length !== 3) return bucketStart

  const [year, month, day] = parts

  if (groupBy === "DAY") {
    return `${day}/${month}`
  }
  if (groupBy === "WEEK") {
    return formatWeek(`${day}/${month}`)
  }
  if (groupBy === "MONTH") {
    return `${month}/${year}`
  }
  return `${day}/${month}`
}

export function MemberCountTrendCard({
  title,
  description,
  emptyMessage,
  countLabel,
  data,
  groupBy,
  formatWeek,
  gradientId,
  strokeColor,
  badgeClassName,
  badgeValueClassName,
}: MemberCountTrendCardProps) {
  const recharts = useRecharts()

  const totalInPeriod = data.reduce((sum, item) => sum + item.count, 0)
  const chartData = data.map((item) => ({
    ...item,
    formattedLabel: formatMemberBucketLabel(item.bucketStart, groupBy, formatWeek),
  }))

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs flex flex-col justify-between">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{description}</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span
            className={`rounded-xl font-semibold px-3 py-1.5 text-xs border ${badgeClassName}`}
          >
            {countLabel}:{" "}
            <strong className={`font-bold ${badgeValueClassName}`}>
              {totalInPeriod.toLocaleString("vi-VN")}
            </strong>
          </span>
        </div>
      </header>

      <div className="h-[280px] w-full mt-4">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            {emptyMessage}
          </div>
        ) : !recharts ? (
          <div className="h-full w-full rounded-xl bg-slate-100/70 animate-pulse" />
        ) : (
          <recharts.ResponsiveContainer width="100%" height="100%">
            <recharts.AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <recharts.CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#f1f5f9"
              />
              <recharts.XAxis
                dataKey="formattedLabel"
                tickLine={false}
                axisLine={{ stroke: "#e2e8f0" }}
                tick={{ fill: "#64748b", fontSize: 12 }}
                interval="preserveStartEnd"
              />
              <recharts.YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
              />
              <recharts.Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderRadius: "12px",
                  borderColor: "#e2e8f0",
                  boxShadow: "0 10px 15px -3px rgba(0,0,0,0.08)",
                  fontSize: "12px",
                }}
                formatter={(value: unknown) => [
                  Number(value).toLocaleString("vi-VN"),
                  countLabel,
                ]}
                labelFormatter={(label) => String(label)}
              />
              <recharts.Area
                type="monotone"
                dataKey="count"
                stroke={strokeColor}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
                activeDot={{ r: 5, fill: strokeColor, stroke: "#ffffff", strokeWidth: 2 }}
              />
            </recharts.AreaChart>
          </recharts.ResponsiveContainer>
        )}
      </div>
    </section>
  )
}

interface MemberConsultationTrendChartProps {
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
}

export function MemberConsultationTrendChart({
  data,
  groupBy,
}: MemberConsultationTrendChartProps) {
  const { t } = useTranslation("health")

  return (
    <MemberCountTrendCard
      title={t("memberStatistics.consultations.trend.title")}
      description={t("memberStatistics.consultations.trend.description")}
      emptyMessage={t("memberStatistics.consultations.trend.empty")}
      countLabel={t("memberStatistics.consultations.trend.countLabel")}
      data={data}
      groupBy={groupBy}
      formatWeek={(date) => t("memberStatistics.filter.weekFrom", { date })}
      gradientId="colorMemberConsultations"
      strokeColor="#0284c7"
      badgeClassName="bg-cyan-50 text-cyan-700 border-cyan-100"
      badgeValueClassName="text-cyan-800"
    />
  )
}
