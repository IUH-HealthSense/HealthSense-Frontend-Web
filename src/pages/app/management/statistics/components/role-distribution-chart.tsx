import { useTranslation } from "react-i18next"
import { USER_ROLES, roleLabel } from "@/constants/roles"
import type { CategoryCount, StatisticsUserRole } from "@/types/statistics"
import {
  DistributionDonutCard,
  type DistributionSlice,
} from "./status-distribution-chart"

interface RoleDistributionChartProps {
  data: CategoryCount<StatisticsUserRole>[]
}

const ROLE_COLORS: Record<string, string> = {
  [USER_ROLES.SUPER_ADMIN]: "#6366f1",
  [USER_ROLES.ADMIN]: "#3b82f6",
  [USER_ROLES.DOCTOR]: "#10b981",
  [USER_ROLES.MEMBER]: "#8b5cf6",
}

export function RoleDistributionChart({ data }: RoleDistributionChartProps) {
  const { t } = useTranslation("management")

  const totalUsers = data.reduce((sum, item) => sum + item.count, 0)

  // Map roles strictly by KEY
  const chartData: DistributionSlice[] = data.map((item) => {
    const label = roleLabel(item.key) || item.key
    const color = ROLE_COLORS[item.key] || "#94a3b8"
    // Safe percentage handling: 0 if totalUsers === 0 to avoid NaN
    const percentNum = totalUsers > 0 ? (item.count / totalUsers) * 100 : 0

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
      title={t("statistics.roleDistribution.title")}
      description={t("statistics.roleDistribution.description")}
      emptyMessage={t("statistics.roleDistribution.empty")}
      total={totalUsers}
      items={chartData}
    />
  )
}
