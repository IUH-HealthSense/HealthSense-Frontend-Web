import { useTranslation } from "react-i18next"
import { Info } from "lucide-react"
import { useRecharts } from "@/hooks/use-recharts"
import type {
  PaymentRevenueTrendBucket,
  StatisticsGroupBy,
} from "@/types/statistics"
import { formatVnd } from "@/constants/credits"
import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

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

interface PaymentChartInfoButtonProps {
  tooltipText: string
}

function PaymentChartInfoButton({ tooltipText }: PaymentChartInfoButtonProps) {
  return (
    <TooltipProvider delayDuration={200}>
      <UiTooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={tooltipText}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-xs">
          {tooltipText}
        </TooltipContent>
      </UiTooltip>
    </TooltipProvider>
  )
}

interface PaymentTrendCardHeaderProps {
  title: string
  description: string
  tooltipText: string
  summaryLabel: string
  summaryValue: string
  summaryValueClassName: string
}

export function PaymentTrendCardHeader({
  title,
  description,
  tooltipText,
  summaryLabel,
  summaryValue,
  summaryValueClassName,
}: PaymentTrendCardHeaderProps) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
      <div>
        <div className="flex items-center gap-1.5">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <PaymentChartInfoButton tooltipText={tooltipText} />
        </div>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>

      <div className="flex items-center gap-2 self-start sm:self-auto">
        <div className="text-right">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {summaryLabel}
          </span>
          <div className={`text-lg font-bold ${summaryValueClassName}`}>
            {summaryValue}
          </div>
        </div>
      </div>
    </header>
  )
}

interface PaymentRevenueTrendChartProps {
  data: PaymentRevenueTrendBucket[]
  groupBy: StatisticsGroupBy
}

export function PaymentRevenueTrendChart({
  data,
  groupBy,
}: PaymentRevenueTrendChartProps) {
  const { t } = useTranslation("management")
  const recharts = useRecharts()

  const totalInPeriod = data.reduce((sum, item) => sum + item.creditPurchaseVnd, 0)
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
        title={t("statistics.payments.revenueTrend.title")}
        description={t("statistics.payments.revenueTrend.description")}
        tooltipText={t("statistics.payments.revenueTrend.tooltip")}
        summaryLabel={t("statistics.payments.revenueTrend.totalLabel")}
        summaryValue={formatVnd(totalInPeriod)}
        summaryValueClassName="text-success-600"
      />

      <div className="h-72 w-full mt-6">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-slate-400">
            {t("statistics.payments.revenueTrend.empty")}
          </div>
        ) : !recharts ? (
          <div className="h-full w-full rounded-xl bg-slate-100/70 animate-pulse" />
        ) : (
          <recharts.ResponsiveContainer width="100%" height="100%">
            <recharts.BarChart
              data={chartData}
              margin={{ top: 10, right: 10, left: 10, bottom: 20 }}
            >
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
                tickLine={false}
                axisLine={false}
                tick={{ fill: "#64748b", fontSize: 11 }}
                tickFormatter={(val: number) => {
                  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`
                  if (val >= 1_000) return `${(val / 1_000).toFixed(0)}k`
                  return String(val)
                }}
              />
              <recharts.Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null
                  const item = payload[0].payload as PaymentRevenueTrendBucket & {
                    formattedLabel: string
                  }
                  return (
                    <div className="rounded-xl border border-slate-200/80 bg-white/95 p-3 shadow-md backdrop-blur-xs text-xs space-y-1.5">
                      <div className="font-semibold text-slate-800">
                        {item.formattedLabel}
                      </div>
                      <div className="flex items-center justify-between gap-4 text-primary-600 font-medium">
                        <span>{t("statistics.payments.revenueTrend.creditPurchaseLabel")}:</span>
                        <span className="font-semibold text-slate-900">{formatVnd(item.creditPurchaseVnd)}</span>
                      </div>
                    </div>
                  )
                }}
              />
              <recharts.Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: 10, fontSize: 12 }}
                formatter={(val) => {
                  if (val === "creditPurchaseVnd") return t("statistics.payments.revenueTrend.creditPurchaseLabel")
                  return String(val)
                }}
              />
              <recharts.Bar
                dataKey="creditPurchaseVnd"
                fill="#8b5cf6"
                radius={[4, 4, 0, 0]}
              />
            </recharts.BarChart>
          </recharts.ResponsiveContainer>
        )}
      </div>
    </section>
  )
}
