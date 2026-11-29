import { useTranslation } from "react-i18next"
import { useRecharts } from "@/hooks/use-recharts"
import type { StatisticsCountBucket, StatisticsGroupBy } from "@/types/statistics"
import { PaymentTrendCardHeader } from "./payment-revenue-trend-chart"

function formatBucketLabel(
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

interface PaymentTransactionTrendChartProps {
  data: StatisticsCountBucket[]
  groupBy: StatisticsGroupBy
}

export function PaymentTransactionTrendChart({
  data,
  groupBy,
}: PaymentTransactionTrendChartProps) {
  const { t } = useTranslation("management")
  const recharts = useRecharts()

  const totalInPeriod = data.reduce((sum, item) => sum + item.count, 0)
  const chartData = data.map((item) => ({
    ...item,
    formattedLabel: formatBucketLabel(
      item.bucketStart,
      groupBy,
      (date) => t("statistics.filter.weekFrom", { date })
    ),
  }))

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs flex flex-col justify-between">
      <PaymentTrendCardHeader
        title={t("statistics.payments.transactionTrend.title")}
        description={t("statistics.payments.transactionTrend.description")}
        tooltipText={t("statistics.payments.transactionTrend.tooltip")}
        summaryLabel={t("statistics.payments.transactionTrend.countLabel")}
        summaryValue={totalInPeriod.toLocaleString("vi-VN")}
        summaryValueClassName="text-cyan-600"
      />

      <div className="h-72 w-full mt-6">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            {t("statistics.payments.transactionTrend.empty")}
          </div>
        ) : !recharts ? (
          <div className="h-full w-full rounded-xl bg-slate-100/70 animate-pulse" />
        ) : (
          <recharts.ResponsiveContainer width="100%" height="100%">
            <recharts.AreaChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="txGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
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
                tick={{ fill: "#64748b", fontSize: 11 }}
                dy={8}
              />
              <recharts.YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#64748b", fontSize: 11 }}
              />
              <recharts.Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null
                  const item = payload[0].payload as StatisticsCountBucket & {
                    formattedLabel: string
                  }
                  return (
                    <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-md backdrop-blur-xs text-xs space-y-1">
                      <div className="font-semibold text-slate-800">
                        {item.formattedLabel}
                      </div>
                      <div className="flex items-center gap-2 text-cyan-600 font-medium">
                        <span className="w-2 h-2 rounded-full bg-cyan-600" />
                        <span>
                          {t("statistics.payments.transactionTrend.countLabel")}:{" "}
                          <strong className="text-slate-900">{item.count}</strong>
                        </span>
                      </div>
                    </div>
                  )
                }}
              />
              <recharts.Area
                type="monotone"
                dataKey="count"
                stroke="#0284c7"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#txGradient)"
              />
            </recharts.AreaChart>
          </recharts.ResponsiveContainer>
        )}
      </div>
    </section>
  )
}
