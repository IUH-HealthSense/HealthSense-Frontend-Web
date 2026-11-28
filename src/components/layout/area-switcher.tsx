import { Link, useLocation } from "react-router-dom"
import { useTranslation } from "react-i18next"

import { HsDashboardIcon, HsShieldCareIcon } from "@/components/icons/health-icons"
import { getDefaultGeneralRouteForRole, getDefaultRouteForRole, hasManagementArea } from "@/constants"
import { cn } from "@/lib/utils"
import { useAppShell } from "./app-shell-context"
import { isManagementPath } from "./nav-config"

/**
 * Nút chuyển giữa phân hệ Cá nhân (/app/general) và Quản trị (/app/management), đặt ở đáy sidebar.
 * Chỉ hiện với vai trò có phân hệ Quản trị; hội viên không thấy. Luôn trỏ sang phân hệ còn lại.
 */
export function SidebarAreaToggle() {
  const { t } = useTranslation()
  const { effectiveRole } = useAppShell()
  const location = useLocation()

  if (!hasManagementArea(effectiveRole)) return null

  const inManagement = isManagementPath(location.pathname)
  const target = inManagement
    ? { key: "general", icon: HsDashboardIcon, to: getDefaultGeneralRouteForRole(effectiveRole) }
    : { key: "management", icon: HsShieldCareIcon, to: getDefaultRouteForRole(effectiveRole) }
  const Icon = target.icon

  return (
    <div className="shrink-0 border-t border-shell-border px-2 pb-3 pt-2">
      <Link
        to={target.to}
        title={`${t("areaSwitch.label")}: ${t(`areaSwitch.${target.key}`)}`}
        className={cn(
          "group flex w-full flex-col items-center justify-center rounded-xl px-1 py-2.5 transition-colors",
          "text-slate-600 hover:bg-success-50 hover:text-primary-700"
        )}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-50 border border-primary-100 text-primary-600 transition-colors group-hover:bg-primary-600 group-hover:border-primary-600 group-hover:text-white">
          <Icon className="h-4 w-4" />
        </span>
        <span className="mt-1 max-w-[76px] truncate text-center text-[10px] font-semibold leading-tight tracking-tight">
          {t(`areaSwitch.${target.key}`)}
        </span>
      </Link>
    </div>
  )
}
