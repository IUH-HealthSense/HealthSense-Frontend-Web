import { useState } from "react"
import {
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  Loader2,
  FilterX,
} from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/stores/auth-store"
import { creditsApi } from "@/services/credits.service"
import { parseApiError } from "@/lib/errorHandler"
import { formatRecordDate } from "@/lib/formatters"
import { formatVnd, formatCreditQuantity, getCreditOrderStatusConfig } from "@/constants/credits"
import { saveStoredPendingPayment } from "../hooks/use-credit-purchase"
import type { PageResponse } from "@/types/base"
import type { CreditOrderDetail, CreditOrderSummary } from "@/types/credits"
import { Trans, useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { currentIntlLocale } from "@/lib/i18n"
import {
  CreditTableEmptyCard,
  CreditTableErrorCard,
  CreditTableSkeleton,
} from "./credit-table-states"

interface OrdersHistoryTableProps {
  ordersData: PageResponse<CreditOrderSummary> | null
  loading: boolean
  error: string | null
  page: number
  onPageChange: (newPage: number) => void
  onViewDetail: (orderId: string) => void
  onRetry: () => void
  isFiltered?: boolean
  onResetFilters?: () => void
}

const ORDER_COLUMNS = [
  { key: "orderId", className: "w-[180px] text-xs font-semibold" },
  { key: "package", className: "text-xs font-semibold" },
  { key: "credits", className: "text-xs font-semibold" },
  { key: "amount", className: "text-xs font-semibold" },
  { key: "createdAt", className: "text-xs font-semibold" },
  { key: "status", className: "text-xs font-semibold" },
  { key: "actions", className: "text-right text-xs font-semibold" },
] as const

type ResumeOutcome =
  | { kind: "open"; checkoutUrl: string }
  | { kind: "toast"; title: string; description: string; variant?: "destructive"; refresh?: boolean }

function resolveResumeOutcome(
  data: CreditOrderDetail,
  userId: string,
  t: TFunction<"credits">
): ResumeOutcome {
  if (data.order.status === "PAID") {
    return {
      kind: "toast",
      title: t("ordersTable.toast.alreadyPaidTitle"),
      description: t("ordersTable.toast.alreadyPaidDescription"),
      refresh: true,
    }
  }
  if (data.order.status !== "PENDING_PAYMENT") {
    return {
      kind: "toast",
      title: t("ordersTable.toast.notPayableTitle"),
      description: t("ordersTable.toast.notPayableDescription", { status: data.order.status }),
    }
  }
  const payment = data.payment
  const isExpired = payment?.expiresAt ? new Date(payment.expiresAt).getTime() <= Date.now() : false
  if (isExpired) {
    return {
      kind: "toast",
      title: t("ordersTable.toast.linkExpiredTitle"),
      description: t("ordersTable.toast.linkExpiredDescription"),
      variant: "destructive",
    }
  }
  if (payment?.status === "CREATING") {
    return {
      kind: "toast",
      title: t("ordersTable.toast.creatingTitle"),
      description: t("ordersTable.toast.creatingDescription"),
    }
  }
  if (
    payment?.provider === "PAYOS" &&
    payment?.status === "PENDING" &&
    payment.checkoutUrl &&
    payment.checkoutUrl.startsWith("https://")
  ) {
    if (userId) {
      saveStoredPendingPayment({
        userId,
        orderId: String(data.order.id),
        attemptId: String(payment.attemptId),
        packageId: String(data.order.packageId),
        orderCode: payment.orderCode,
        checkoutUrl: payment.checkoutUrl,
        expiresAt: payment.expiresAt,
        createdAt: data.order.createdAt,
      })
    }
    return { kind: "open", checkoutUrl: payment.checkoutUrl }
  }
  return {
    kind: "toast",
    title: t("ordersTable.toast.noLinkTitle"),
    description: t("ordersTable.toast.noLinkDescription"),
    variant: "destructive",
  }
}

function OrderHistoryRow({
  order,
  isResuming,
  onResume,
  onViewDetail,
}: {
  order: CreditOrderSummary
  isResuming: boolean
  onResume: (orderId: string) => void
  onViewDetail: (orderId: string) => void
}) {
  const { t } = useTranslation("credits")
  const statusCfg = getCreditOrderStatusConfig(order.status)

  return (
    <TableRow className="hover:bg-muted/30">
      <TableCell className="font-mono text-xs font-semibold text-foreground">#{order.id}</TableCell>
      <TableCell>
        <div className="space-y-0.5">
          <div className="font-medium text-xs text-foreground line-clamp-1">{order.packageName}</div>
          {order.packageCode && (
            <span className="text-[10px] text-muted-foreground font-mono">{order.packageCode}</span>
          )}
        </div>
      </TableCell>
      <TableCell className="text-xs font-bold text-success-600">
        +{formatCreditQuantity(order.creditQuantity)}
      </TableCell>
      <TableCell className="text-xs font-semibold text-foreground">
        {formatVnd(order.amountVnd)}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {formatRecordDate(order.createdAt)}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={`text-[11px] font-medium ${statusCfg.className}`}>
          {statusCfg.label}
        </Badge>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-1.5">
          {order.status === "PENDING_PAYMENT" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onResume(order.id)}
              disabled={isResuming}
              className="h-8 text-xs gap-1.5 font-semibold text-primary border-primary/30 hover:bg-primary/10"
            >
              {isResuming ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ExternalLink className="h-3.5 w-3.5" />
              )}
              {t("ordersTable.resumePayment")}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onViewDetail(order.id)}
            className="h-8 text-xs gap-1.5 hover:bg-primary/10 hover:text-primary"
          >
            <Eye className="h-3.5 w-3.5" /> {t("shared.details")}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

function OrdersPaginationBar({
  page,
  totalPages,
  totalElements,
  loading,
  onPageChange,
}: {
  page: number
  totalPages: number
  totalElements: number
  loading: boolean
  onPageChange: (newPage: number) => void
}) {
  const { t } = useTranslation("credits")
  if (totalPages <= 0) return null

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-2 pt-1 text-xs text-muted-foreground">
      <div>
        <Trans
          t={t}
          i18nKey="ordersTable.pagination"
          values={{
            page,
            totalPages: Math.max(1, totalPages),
            total: totalElements.toLocaleString(currentIntlLocale()),
          }}
          components={{ strong: <span className="font-semibold text-foreground" /> }}
        />
      </div>
      {totalPages > 1 && (
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1 || loading}
            className="h-8 px-2.5 gap-1 text-xs"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> {t("shared.prev")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages || loading}
            className="h-8 px-2.5 gap-1 text-xs"
          >
            {t("shared.next")} <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  )
}

function OrdersEmptyState({
  isFiltered,
  onResetFilters,
}: {
  isFiltered: boolean
  onResetFilters?: () => void
}) {
  const { t } = useTranslation("credits")
  const icon = isFiltered ? (
    <FilterX className="h-10 w-10 text-muted-foreground/40 mx-auto" />
  ) : (
    <ShoppingBag className="h-12 w-12 text-muted-foreground/40 mx-auto" />
  )
  const action =
    isFiltered && onResetFilters ? (
      <Button variant="outline" size="sm" onClick={onResetFilters} className="gap-1.5 mt-2 text-xs">
        {t("shared.clearFilters")}
      </Button>
    ) : undefined

  return (
    <CreditTableEmptyCard
      className="rounded-2xl"
      icon={icon}
      title={t(isFiltered ? "ordersTable.filteredEmptyTitle" : "ordersTable.emptyTitle")}
      description={t(
        isFiltered ? "ordersTable.filteredEmptyDescription" : "ordersTable.emptyDescription"
      )}
      action={action}
    />
  )
}

export function OrdersHistoryTable({
  ordersData,
  loading,
  error,
  page,
  onPageChange,
  onViewDetail,
  onRetry,
  isFiltered = false,
  onResetFilters,
}: OrdersHistoryTableProps) {
  const { t } = useTranslation("credits")
  const { toast } = useToast()
  const userSession = useAuthStore((state) => state.userSession)
  const userId = userSession?.userId ? String(userSession.userId) : ""
  const [resumingOrderId, setResumingOrderId] = useState<string | null>(null)

  const handleResumePayment = async (orderId: string) => {
    if (resumingOrderId) return
    setResumingOrderId(orderId)
    try {
      const res = await creditsApi.getOrderById(orderId)
      const outcome = resolveResumeOutcome(res.data, userId, t)
      if (outcome.kind === "open") {
        window.open(outcome.checkoutUrl, "_blank", "noopener,noreferrer")
      } else {
        if (outcome.refresh) window.dispatchEvent(new CustomEvent("credits:refresh"))
        toast({
          title: outcome.title,
          description: outcome.description,
          variant: outcome.variant,
        })
      }
    } catch (err) {
      const parsed = parseApiError(err)
      toast({
        title: t("ordersTable.toast.connectionErrorTitle"),
        description: parsed.userMessage || t("ordersTable.toast.connectionErrorDescription"),
        variant: "destructive",
      })
    } finally {
      setResumingOrderId(null)
    }
  }

  if (loading && !ordersData) {
    return <CreditTableSkeleton rounded />
  }

  if (error && !ordersData) {
    return (
      <CreditTableErrorCard
        title={t("ordersTable.loadError")}
        error={error}
        retryLabel={t("shared.retry")}
        onRetry={onRetry}
        className="rounded-2xl"
      />
    )
  }

  const content = ordersData?.content ?? []
  const totalPages = ordersData?.totalPages ?? 0
  const totalElements = ordersData?.totalElements ?? 0

  if (content.length === 0) {
    return <OrdersEmptyState isFiltered={isFiltered} onResetFilters={onResetFilters} />
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border overflow-hidden bg-card shadow-2xs">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              {ORDER_COLUMNS.map((col) => (
                <TableHead key={col.key} className={col.className}>
                  {t(`ordersTable.columns.${col.key}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {content.map((order) => (
              <OrderHistoryRow
                key={order.id}
                order={order}
                isResuming={resumingOrderId === order.id}
                onResume={(id) => void handleResumePayment(id)}
                onViewDetail={onViewDetail}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      <OrdersPaginationBar
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        loading={loading}
        onPageChange={onPageChange}
      />
    </div>
  )
}
