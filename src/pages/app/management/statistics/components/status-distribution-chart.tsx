import { useTranslation } from "react-i18next"
import { useRecharts, type RechartsModule } from "@/hooks/use-recharts"
import type { CategoryCount, StatisticsAccountStatus } from "@/types/statistics"

export interface DistributionSlice {
  key: string
  name: string
  value: number
  color: string
  percentStr: string
}

interface DistributionDonutCardProps {
  title: string
  description: string
  emptyMessage: string
  total: number
  items: DistributionSlice[]
}

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: "#ffffff",
  borderRadius: "12px",
  borderColor: "#e2e8f0",
  boxShadow: "0 10px 15px -3px rgba(0,0,0,0.08)",
  fontSize: "12px",
  fontWeight: 600,
}

function ManagementDonutPlot({
  recharts,
  items,
}: {
  recharts: RechartsModule
  items: DistributionSlice[]
}) {
  return (
    <recharts.ResponsiveContainer width="100%" height="100%">
      <recharts.PieChart>
        <recharts.Tooltip
          contentStyle={TOOLTIP_CONTENT_STYLE}
          formatter={(value: unknown, name: unknown) => [
            Number(value).toLocaleString("vi-VN"),
            String(name),
          ]}
        />
        <recharts.Pie
          data={items}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={80}
          paddingAngle={3}
          stroke="none"
        >
          {items.map((item) => (
            <recharts.Cell key={item.key} fill={item.color} />
          ))}
        </recharts.Pie>
      </recharts.PieChart>
    </recharts.ResponsiveContainer>
  )
}

export function DistributionDonutCard({
  title,
  description,
  emptyMessage,
  total,
  items,
}: DistributionDonutCardProps) {
  const recharts = useRecharts()

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs flex flex-col justify-between">
      <div>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>

      <div className="h-[210px] w-full my-3">
        {total === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            {emptyMessage}
          </div>
        ) : !recharts ? (
          <div className="h-full w-full rounded-xl bg-slate-100/70 animate-pulse" />
        ) : (
          <ManagementDonutPlot recharts={recharts} items={items} />
        )}
      </div>

      {/* Legend list breakdown */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        {items.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between text-xs"
          >
            <div className="flex items-center gap-2 font-medium text-slate-700">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.name}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <span className="font-semibold text-slate-900">
                {item.value.toLocaleString("vi-VN")}
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                ({item.percentStr}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

interface StatusDistributionChartProps {
  data: CategoryCount<StatisticsAccountStatus>[]
}

const STATUS_COLORS: Record<StatisticsAccountStatus, string> = {
  ACTIVE: "#10b981",
  INACTIVE: "#64748b",
  PENDING_VERIFY: "#f59e0b",
}

export function StatusDistributionChart({ data }: StatusDistributionChartProps) {
  const { t } = useTranslation("management")

  const totalAccounts = data.reduce((sum, item) => sum + item.count, 0)

  // Map status strictly by KEY
  const chartData: DistributionSlice[] = data.map((item) => {
    const label = t(`statistics.statuses.${item.key}`, {
      defaultValue: item.key,
    })
    const color = STATUS_COLORS[item.key] || "#94a3b8"
    // Safe percentage calculation: 0 if totalAccounts === 0 to avoid NaN
    const percentNum = totalAccounts > 0 ? (item.count / totalAccounts) * 100 : 0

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
      title={t("statistics.statusDistribution.title")}
      description={t("statistics.statusDistribution.description")}
      emptyMessage={t("statistics.statusDistribution.empty")}
      total={totalAccounts}
      items={chartData}
    />
  )
}
