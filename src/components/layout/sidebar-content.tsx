import { Link, useLocation } from "react-router-dom"
import { allNavigationGroups, isManagementGroup, isManagementPath, type NavigationItem } from "./nav-config"
import { useAppShell } from "./app-shell-context"
import { useNavLabel } from "./use-nav-label"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export function SidebarContent() {
  const location = useLocation()
  const { effectiveRole } = useAppShell()
  const { itemLabel, itemShortLabel } = useNavLabel()

  // Staff có cả hai phân hệ: chỉ hiện nhóm của phân hệ đang đứng, chuyển phân hệ bằng nút trên topbar
  const inManagement = isManagementPath(location.pathname)
  const currentGroups = allNavigationGroups.filter((group) => isManagementGroup(group.id) === inManagement)

  function isItemActive(item: NavigationItem): boolean {
    if (item.exact) {
      return location.pathname === item.href
    }
    return location.pathname.startsWith(item.href) && item.href !== "/"
  }

  return (
    <TooltipProvider delayDuration={150}>
      <nav className="flex-1 space-y-4 px-2 py-3">
        {currentGroups.map((group, groupIdx) => {
          // Filter items by allowedRoles using effectiveRole
          const visibleItems = group.items.filter((item) =>
            item.allowedRoles.includes(effectiveRole)
          )

          if (visibleItems.length === 0) {
            return null
          }

          return (
            <div key={group.id} className="space-y-1.5">
              {groupIdx > 0 && (
                <div className="my-2.5 w-8 mx-auto border-t border-shell-border" />
              )}

              <div className="space-y-1.5">
                {visibleItems.map((item) => {
                  const active = isItemActive(item)
                  const Icon = item.icon
                  
                  const visibleSubItems = item.subItems?.filter(sub => sub.allowedRoles.includes(effectiveRole)) || []
                  const hasVisibleSubItems = visibleSubItems.length > 0
                  const targetHref = hasVisibleSubItems ? visibleSubItems[0].href : item.href

                  const linkElement = (
                    <Link
                      to={targetHref}
                      className={`group relative flex flex-col items-center justify-center w-full py-2.5 px-1 rounded-xl transition-all duration-150 ${
                        active
                          ? "bg-gradient-to-br from-primary-600 via-cyan-500 to-success-500 text-white shadow-md shadow-success-500/20 ring-1 ring-white/40"
                          : "text-slate-600 hover:bg-success-50/90 hover:text-primary-700"
                      }`}
                    >
                      {active && (
                        <span className="absolute -left-2 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-success-500 shadow-[0_0_8px_rgba(22,163,122,0.5)]" aria-hidden="true" />
                      )}
                      <div className="relative">
                        <Icon
                          className={`h-5 w-5 shrink-0 transition-colors ${
                            active ? "text-white" : "text-slate-500 group-hover:text-primary-600"
                          }`}
                        />
                        {item.badge && (
                          <span className="absolute -top-1 -right-1.5 h-2 w-2 rounded-full bg-danger-500 ring-2 ring-white" />
                        )}
                      </div>
                      <span
                        className={`text-[10px] text-center leading-tight mt-1 max-w-[76px] truncate tracking-tight ${
                          active ? "font-bold text-white" : "font-semibold text-slate-600 group-hover:text-primary-700"
                        }`}
                      >
                        {itemShortLabel(item)}
                      </span>
                    </Link>
                  )

                  return (
                    <Tooltip key={item.id}>
                      <TooltipTrigger asChild className="w-full">
                        {linkElement}
                      </TooltipTrigger>
                      <TooltipContent
                        side="right"
                        sideOffset={12}
                        className="font-semibold bg-slate-900 text-white text-xs py-1.5 px-3 rounded-lg z-50"
                      >
                        {itemLabel(item)}
                        {item.badge ? ` (${item.badge})` : ""}
                      </TooltipContent>
                    </Tooltip>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>
    </TooltipProvider>
  )
}


