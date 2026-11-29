import { useTranslation } from "react-i18next"
import { HelpCircle } from "lucide-react"
import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { CategoryCount, CreditOrderStatus } from "@/types/statistics"
import {
  MemberDonutChartCard,
  type MemberDonutSlice,
} from "../consultations/member-consultation-status-chart"

interface MemberPaymentStatusChartProps {
  data: CategoryCount<CreditOrderStatus>[]
}

const ORDER_STATUS_COLORS: Record<CreditOrderStatus, string> = {
  PENDING_PAYMENT: "#f59e0b",
  PAID: "#10b981",
  CANCELLED: "#ef4444",
  EXPIRED: "#94a3b8",
  REQUIRES_REVIEW: "#8b5cf6",
}

export function MemberPaymentStatusChart({
  data,
}: MemberPaymentStatusChartProps) {
  const { t } = useTranslation("health")

  const filteredData = data.filter(
    (item) => item.key !== "EXPIRED" && item.key !== "REQUIRES_REVIEW"
  )
  const totalOrders = filteredData.reduce((sum, item) => sum + item.count, 0)

  // Map status strictly by KEY
  const chartData: MemberDonutSlice[] = filteredData.map((item) => {
    const label = t(`memberStatistics.payments.statuses.${item.key}`, {
      defaultValue: item.key,
    })
    const color = ORDER_STATUS_COLORS[item.key] || "#94a3b8"
    const percentNum = totalOrders > 0 ? (item.count / totalOrders) * 100 : 0

    return {
      key: item.key,
      name: label,
      value: item.count,
      color,
      percentStr: percentNum.toFixed(1),
    }
  })

  return (
    <MemberDonutChartCard
      title={t("memberStatistics.payments.statusDistribution.title")}
      description={t("memberStatistics.payments.statusDistribution.description")}
      emptyMessage={t("memberStatistics.payments.statusDistribution.empty")}
      total={totalOrders}
      items={chartData}
      titleExtra={
        <TooltipProvider delayDuration={200}>
          <UiTooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 shrink-0"
                aria-label="info"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs text-xs font-normal">
              {t("memberStatistics.payments.statusDistribution.createdAtTooltip")}
            </TooltipContent>
          </UiTooltip>
        </TooltipProvider>
      }
    />
  )
}
