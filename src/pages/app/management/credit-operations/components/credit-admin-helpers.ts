import { currentIntlLocale } from "@/lib/i18n"
import type { MemberAccountStatus } from "@/types/credits"

export interface PaginationItem {
  key: string
  value: number | "..."
}

export function buildPaginationItems(page: number, totalPages: number): PaginationItem[] {
  const items: PaginationItem[] = []
  const total = Math.max(1, totalPages)

  if (total <= 5) {
    for (let i = 1; i <= total; i++) {
      items.push({ key: `page-${i}`, value: i })
    }
    return items
  }

  items.push({ key: "page-1", value: 1 })
  if (page > 3) {
    items.push({ key: "dots-left", value: "..." })
  }

  const start = Math.max(2, page - 1)
  const end = Math.min(total - 1, page + 1)
  for (let i = start; i <= end; i++) {
    items.push({ key: `page-${i}`, value: i })
  }

  if (page < total - 2) {
    items.push({ key: "dots-right", value: "..." })
  }
  items.push({ key: `page-${total}`, value: total })

  return items
}

const ACCOUNT_STATUS_BADGE_META: Record<
  MemberAccountStatus,
  { className: string; labelKey: string }
> = {
  ACTIVE: {
    className: "text-[11px] font-semibold bg-success-500/10 text-success-600 border-success-500/30",
    labelKey: "admin.accountStatus.active",
  },
  PENDING_VERIFY: {
    className: "text-[11px] font-semibold bg-warning-500/10 text-warning-600 border-warning-500/30",
    labelKey: "admin.accountStatus.pendingVerify",
  },
  INACTIVE: {
    className: "text-[11px] font-semibold bg-muted text-muted-foreground border-border",
    labelKey: "admin.accountStatus.inactive",
  },
}

export function getMemberAccountStatusMeta(status: MemberAccountStatus): {
  className: string
  labelKey: string
} {
  return ACCOUNT_STATUS_BADGE_META[status] ?? ACCOUNT_STATUS_BADGE_META.INACTIVE
}

export function formatAdminCreditDate(value?: string | null): string {
  if (!value) return "—"
  return new Date(value).toLocaleDateString(currentIntlLocale(), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}
