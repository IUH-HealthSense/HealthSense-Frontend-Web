import { useTranslation } from "react-i18next"
import { useRecharts } from "@/hooks/use-recharts"
import type { StatisticsCountBucket, StatisticsGroupBy } from "@/types/statistics"

interface ManagementCountTrendCardProps {
  title: string
  description: string
  emptyMessage: string
  countLabel: string
  fromLabel: string
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
  formatWeek: (date: string) => string
  gradientId: string
  strokeColor: string
  badgeClassName: string
  badgeValueClassName: string
}

function formatManagementBucketLabel(
  bucketStart: string,
  groupBy: StatisticsGroupBy,
  formatWeek: (date: string) => string
): string {
  // bucketStart is YYYY-MM-DD (e.g. "2026-10-01")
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

export function ManagementCountTrendCard({
  title,
  description,
  emptyMessage,
  countLabel,
  fromLabel,
  data,
  groupBy,
  formatWeek,
  gradientId,
  strokeColor,
  badgeClassName,
  badgeValueClassName,
}: ManagementCountTrendCardProps) {
  const recharts = useRecharts()

  const totalInPeriod = data.reduce((sum, item) => sum + item.count, 0)
  const chartData = data.map((item) => ({
    ...item,
    formattedLabel: formatManagementBucketLabel(item.bucketStart, groupBy, formatWeek),
  }))

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs flex flex-col justify-between">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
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
      </div>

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
                stroke="#f1f5f9"
                vertical={false}
              />
              <recharts.XAxis
                dataKey="formattedLabel"
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <recharts.YAxis
                stroke="#94a3b8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <recharts.Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderRadius: "12px",
                  borderColor: "#e2e8f0",
                  boxShadow: "0 10px 15px -3px rgba(0,0,0,0.08)",
                  fontSize: "12px",
                  fontWeight: 600,
                }}
                formatter={(value: unknown) => [
                  Number(value).toLocaleString("vi-VN"),
                  countLabel,
                ]}
                labelFormatter={(_label, payload) => {
                  const raw = payload?.[0]?.payload as
                    | { bucketStart?: string }
                    | undefined
                  if (raw?.bucketStart) {
                    return `${fromLabel}: ${raw.bucketStart}`
                  }
                  return ""
                }}
              />
              <recharts.Area
                type="monotone"
                dataKey="count"
                stroke={strokeColor}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
              />
            </recharts.AreaChart>
          </recharts.ResponsiveContainer>
        )}
      </div>
    </div>
  )
}

interface RegistrationTrendChartProps {
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
}

export function RegistrationTrendChart({ data, groupBy }: RegistrationTrendChartProps) {
  const { t } = useTranslation("management")

  return (
    <ManagementCountTrendCard
      title={t("statistics.trend.title")}
      description={t("statistics.trend.description")}
      emptyMessage={t("statistics.trend.empty")}
      countLabel={t("statistics.trend.countLabel")}
      fromLabel={t("statistics.filter.from")}
      data={data}
      groupBy={groupBy}
      formatWeek={(date) => t("statistics.filter.weekFrom", { date })}
      gradientId="colorRegistrations"
      strokeColor="#10b981"
      badgeClassName="bg-success-50 text-success-700 border-success-100"
      badgeValueClassName="text-success-800"
    />
  )
}
