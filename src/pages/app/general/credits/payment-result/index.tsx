import { useCallback, useEffect, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  ShoppingBag,
  ExternalLink,
  Ban,
} from "lucide-react"

import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/stores/auth-store"
import { creditsApi } from "@/services/credits.service"
import { parseApiError } from "@/lib/errorHandler"
import {
  formatVnd,
  formatCreditQuantity,
  getCreditOrderStatusConfig,
  getCreditPaymentProviderConfig,
  getCreditPaymentStatusConfig,
} from "@/constants/credits"
import {
  getStoredPendingPayment,
  clearStoredPendingPayment,
  saveStoredPendingPayment,
} from "../hooks/use-credit-purchase"
import type { CreditOrderDetail } from "@/types/credits"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import i18n from "@/lib/i18n"

// 20 lần * 3.5s ~ 70 giây
const MAX_AUTO_POLL_COUNT = 20
const POLL_INTERVAL_MS = 3500
const TERMINAL_CLEANUP_STATUSES = new Set(["CANCELLED", "EXPIRED", "REQUIRES_REVIEW"])

const STATUS_HERO_CONFIG = {
  PAID: {
    Icon: CheckCircle2,
    circleClass: "bg-success-100 text-success-600",
    iconClass: "h-10 w-10",
    titleKey: "paymentResult.paid.title",
    descKey: "paymentResult.paid.description",
  },
  CANCELLED: {
    Icon: XCircle,
    circleClass: "bg-slate-100 text-slate-600",
    iconClass: "h-10 w-10",
    titleKey: "paymentResult.cancelled.title",
    descKey: "paymentResult.cancelled.description",
  },
  EXPIRED: {
    Icon: Clock,
    circleClass: "bg-danger-100 text-danger-600",
    iconClass: "h-10 w-10",
    titleKey: "paymentResult.expired.title",
    descKey: "paymentResult.expired.description",
  },
  REQUIRES_REVIEW: {
    Icon: AlertTriangle,
    circleClass: "bg-warning-100 text-warning-600",
    iconClass: "h-10 w-10",
    titleKey: "paymentResult.review.title",
    descKey: "paymentResult.review.description",
  },
} as const

function syncPaymentStorage(userId: string, data: CreditOrderDetail): void {
  if (!userId) return
  if (data.payment && data.order.status === "PENDING_PAYMENT") {
    saveStoredPendingPayment({
      userId,
      orderId: String(data.order.id),
      attemptId: String(data.payment.attemptId),
      packageId: String(data.order.packageId),
      orderCode: data.payment.orderCode,
      checkoutUrl: data.payment.checkoutUrl,
      expiresAt: data.payment.expiresAt,
      createdAt: data.order.createdAt,
    })
  } else if (TERMINAL_CLEANUP_STATUSES.has(data.order.status)) {
    clearStoredPendingPayment(userId)
  }
}

function getCancelToastInfo(status: string, t: TFunction<"credits">) {
  if (status === "PAID") {
    return {
      title: t("orderDetail.toast.paidTitle"),
      description: t("paymentResult.toast.paidBeforeCancelDescription"),
      clearStorage: true,
      refreshWallet: true,
    }
  }
  if (status === "CANCELLED") {
    return {
      title: t("orderDetail.toast.cancelledTitle"),
      description: t("paymentResult.toast.cancelledDescription"),
      clearStorage: true,
      refreshWallet: false,
    }
  }
  return {
    title: t("paymentResult.toast.orderStatusTitle"),
    description: t("paymentResult.toast.orderStatusDescription", { status }),
    clearStorage: false,
    refreshWallet: false,
  }
}

function PaymentStatusHero({
  orderDetail,
  pollStopped,
  onRestartPolling,
}: {
  orderDetail: CreditOrderDetail
  pollStopped: boolean
  onRestartPolling: () => void
}) {
  const { t } = useTranslation("credits")
  const { order, payment } = orderDetail

  if (order.status === "PENDING_PAYMENT") {
    const isCreating = payment?.status === "CREATING"
    return (
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary-100 text-primary-600">
          <Clock className="h-10 w-10 animate-pulse" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            {t(isCreating ? "paymentResult.pending.creatingTitle" : "paymentResult.pending.title")}
          </h2>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            {t(
              isCreating
                ? "paymentResult.pending.creatingDescription"
                : "paymentResult.pending.description"
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-primary-700 bg-primary-50 px-3.5 py-1.5 rounded-full border border-primary-200/60">
          <RefreshCw className={`h-3.5 w-3.5 ${!pollStopped ? "animate-spin" : ""}`} />
          <span>
            {t(!pollStopped ? "paymentResult.pending.polling" : "paymentResult.pending.pollingStopped")}
          </span>
          {pollStopped && (
            <Button
              variant="link"
              size="sm"
              onClick={onRestartPolling}
              className="h-auto p-0 text-xs font-semibold text-primary-700 underline"
            >
              {t("packagesGrid.checkAgain")}
            </Button>
          )}
        </div>
      </div>
    )
  }

  const cfg = STATUS_HERO_CONFIG[order.status as keyof typeof STATUS_HERO_CONFIG]
  if (!cfg) return null
  const Icon = cfg.Icon

  return (
    <div className="flex flex-col items-center text-center space-y-4">
      <div className={`flex h-16 w-16 items-center justify-center rounded-full ${cfg.circleClass}`}>
        <Icon className={cfg.iconClass} />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-foreground">{t(cfg.titleKey)}</h2>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{t(cfg.descKey)}</p>
      </div>
    </div>
  )
}

function PaymentOrderSummaryCard({ orderDetail }: { orderDetail: CreditOrderDetail }) {
  const { t } = useTranslation("credits")
  const { order, payment } = orderDetail
  const orderStatusConfig = getCreditOrderStatusConfig(order.status)
  const paymentStatusConfig = payment?.status ? getCreditPaymentStatusConfig(payment.status) : null
  const providerConfig = payment?.provider ? getCreditPaymentProviderConfig(payment.provider) : null

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-3.5">
      <div className="flex items-center justify-between text-xs pb-3 border-b border-border/70">
        <span className="text-muted-foreground font-medium">{t("purchaseDialog.orderId")}</span>
        <span className="font-mono font-semibold text-foreground">#{order.id}</span>
      </div>

      {payment?.orderCode && (
        <div className="flex items-center justify-between text-xs pb-3 border-b border-border/70">
          <span className="text-muted-foreground font-medium">{t("orderDetail.payosOrderCode")}</span>
          <span className="font-mono font-semibold text-foreground">#{payment.orderCode}</span>
        </div>
      )}

      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{t("paymentResult.packageName")}</span>
        <span className="font-semibold text-foreground">{order.packageName}</span>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{t("purchaseDialog.creditsReceived")}</span>
        <span className="font-bold text-success-600 text-sm">
          +{formatCreditQuantity(order.creditQuantity)}
        </span>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{t("purchaseDialog.totalPaid")}</span>
        <span className="font-extrabold text-foreground text-sm">{formatVnd(order.amountVnd)}</span>
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{t("purchaseDialog.method")}</span>
        <span className="font-medium text-foreground">
          {providerConfig?.label || payment?.provider}
        </span>
      </div>

      <div className="flex items-center justify-between text-xs pt-1">
        <span className="text-muted-foreground">{t("paymentResult.orderStatus")}</span>
        <Badge className={`text-xs font-semibold ${orderStatusConfig?.className}`}>
          {orderStatusConfig?.label || order.status}
        </Badge>
      </div>

      {payment?.status && (
        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-muted-foreground">{t("paymentResult.paymentStatus")}</span>
          <Badge className={`text-xs font-medium ${paymentStatusConfig?.className}`}>
            {paymentStatusConfig?.label || payment.status}
          </Badge>
        </div>
      )}
    </div>
  )
}

function PaymentResultActions({
  orderDetail,
  isCancelling,
  onRecheck,
  onCancel,
  onBackToWallet,
  onViewOrderHistory,
}: {
  orderDetail: CreditOrderDetail
  isCancelling: boolean
  onRecheck: () => void
  onCancel: () => void
  onBackToWallet: () => void
  onViewOrderHistory: () => void
}) {
  const { t } = useTranslation("credits")
  const { order, payment } = orderDetail

  if (order.status === "PENDING_PAYMENT") {
    const hasHttpsCheckout = Boolean(payment?.checkoutUrl?.startsWith("https://"))
    return (
      <div className="space-y-2.5 pt-2">
        {hasHttpsCheckout && (
          <Button
            className="w-full gap-2 font-semibold shadow-xs"
            onClick={() => window.location.assign(payment!.checkoutUrl!)}
          >
            <ExternalLink className="h-4 w-4" /> {t("paymentResult.openPayos")}
          </Button>
        )}

        <div className="flex gap-2.5">
          <Button variant="outline" className="flex-1 gap-1.5" onClick={onRecheck}>
            <RefreshCw className="h-4 w-4" /> {t("packagesGrid.checkAgain")}
          </Button>
          <Button
            variant="destructive"
            className="flex-1 gap-1.5"
            onClick={onCancel}
            disabled={isCancelling}
          >
            <Ban className="h-4 w-4" />
            {isCancelling ? t("orderDetail.cancelling") : t("paymentResult.cancelPayment")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-2.5 pt-2">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <Button className="flex-1 gap-1.5 font-semibold" onClick={onBackToWallet}>
          <ArrowLeft className="h-4 w-4" /> {t("paymentResult.backToWallet")}
        </Button>
        <Button variant="outline" className="flex-1 gap-1.5" onClick={onViewOrderHistory}>
          <ShoppingBag className="h-4 w-4" /> {t("paymentResult.viewOrderHistory")}
        </Button>
      </div>
    </div>
  )
}

export default function CreditPaymentResultPage() {
  const { t } = useTranslation("credits")
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { toast } = useToast()

  const userSession = useAuthStore((state) => state.userSession)
  const userId = userSession?.userId ? String(userSession.userId) : ""

  const [orderDetail, setOrderDetail] = useState<CreditOrderDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorText, setErrorText] = useState<string | null>(null)
  const [isCancelling, setIsCancelling] = useState(false)
  const [pollCount, setPollCount] = useState(0)
  const [pollStopped, setPollStopped] = useState(false)

  const hasRefreshedRef = useRef(false)
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const pendingPayment = userId ? getStoredPendingPayment(userId) : null
  const [activeOrderId, setActiveOrderId] = useState<string | null>(
    pendingPayment?.orderId || searchParams.get("orderId") || null
  )

  const fetchOrder = useCallback(
    async (isBackgroundPoll = false, overrideOrderId?: string) => {
      const orderIdToFetch = overrideOrderId || activeOrderId
      if (!orderIdToFetch) return
      try {
        if (!isBackgroundPoll) {
          setLoading(true)
          setErrorText(null)
        }
        const res = await creditsApi.getOrder(orderIdToFetch)
        const data = res.data
        setOrderDetail(data)
        syncPaymentStorage(userId, data)

        if (data.order.status === "PAID" && !hasRefreshedRef.current) {
          hasRefreshedRef.current = true
          if (userId) clearStoredPendingPayment(userId)
          window.dispatchEvent(new CustomEvent("credits:refresh"))
          toast({
            title: i18n.t("credits:paymentResult.toast.paidTitle"),
            description: i18n.t("credits:paymentResult.toast.paidDescription", {
              count: data.order.creditQuantity,
            }),
          })
        }
      } catch (err) {
        if (!isBackgroundPoll) {
          const parsed = parseApiError(err)
          setErrorText(parsed.userMessage || i18n.t("credits:paymentResult.loadError"))
        }
      } finally {
        setLoading(false)
      }
    },
    [activeOrderId, userId, toast]
  )

  useEffect(() => {
    if (activeOrderId) {
      void fetchOrder(false, activeOrderId)
      return
    }
    const redirectNotFound = () => {
      toast({
        title: i18n.t("credits:paymentResult.toast.notFoundTitle"),
        description: i18n.t("credits:paymentResult.toast.notFoundDescription"),
      })
      navigate("/app/general/consultations?tab=credits&creditTab=orders", { replace: true })
    }
    creditsApi
      .getOrders({ page: 1, size: 5 })
      .then((res) => {
        const latest = res.data?.content?.[0]
        if (latest?.id) setActiveOrderId(String(latest.id))
        else redirectNotFound()
      })
      .catch(redirectNotFound)
  }, [activeOrderId, fetchOrder, navigate, toast])

  useEffect(() => {
    const isPending = orderDetail?.order.status === "PENDING_PAYMENT"
    if (!isPending || pollStopped || !activeOrderId) {
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current)
        pollTimerRef.current = null
      }
      return
    }
    if (pollCount >= MAX_AUTO_POLL_COUNT) {
      setPollStopped(true)
      return
    }
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return

    pollTimerRef.current = setTimeout(() => {
      setPollCount((prev) => prev + 1)
      void fetchOrder(true)
    }, POLL_INTERVAL_MS)

    return () => {
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current)
        pollTimerRef.current = null
      }
    }
  }, [orderDetail?.order.status, pollCount, pollStopped, activeOrderId, fetchOrder])

  useEffect(() => {
    const handleVisibilityChange = () => {
      const canPoll =
        document.visibilityState === "visible" &&
        orderDetail?.order.status === "PENDING_PAYMENT" &&
        !pollStopped
      if (canPoll) void fetchOrder(true)
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange)
  }, [orderDetail?.order.status, pollStopped, fetchOrder])

  const handleCancelOrder = async () => {
    if (!activeOrderId || isCancelling) return
    setIsCancelling(true)
    try {
      const res = await creditsApi.cancelOrder(activeOrderId)
      const updated = res.data
      setOrderDetail(updated)
      const info = getCancelToastInfo(updated.order.status, t)
      toast({ title: info.title, description: info.description })
      if (info.clearStorage && userId) clearStoredPendingPayment(userId)
      if (info.refreshWallet) window.dispatchEvent(new CustomEvent("credits:refresh"))
    } catch (err) {
      const parsed = parseApiError(err)
      toast({
        title: t("paymentResult.toast.cancelFailedTitle"),
        description: parsed.userMessage || t("orderDetail.toast.tryLater"),
        variant: "destructive",
      })
    } finally {
      setIsCancelling(false)
    }
  }

  const pageHeader = (
    <PageHeader
      breadcrumbs={[
        { label: t("paymentResult.breadcrumbs.consultations"), to: "/app/general/consultations" },
        { label: t("paymentResult.breadcrumbs.credits"), to: "/app/general/consultations?tab=credits" },
        { label: t("paymentResult.title") },
      ]}
      title={t("paymentResult.title")}
    />
  )

  if (loading && !orderDetail) {
    return (
      <Page>
        {pageHeader}
        <PageBody className="items-center justify-center text-center">
          <div className="flex flex-col items-center w-full max-w-md">
            <RefreshCw className="h-10 w-10 text-primary animate-spin mb-4" />
            <h2 className="text-lg font-bold text-foreground mb-1">{t("paymentResult.loadingTitle")}</h2>
            <p className="text-xs text-muted-foreground max-w-sm">{t("paymentResult.loadingDescription")}</p>
          </div>
        </PageBody>
      </Page>
    )
  }

  if (errorText && !orderDetail) {
    return (
      <Page>
        {pageHeader}
        <PageBody className="items-center justify-center text-center">
          <div className="flex flex-col items-center w-full max-w-md">
            <XCircle className="h-12 w-12 text-destructive mb-3" />
            <h2 className="text-lg font-bold text-foreground mb-2">{t("paymentResult.errorTitle")}</h2>
            <p className="text-xs text-muted-foreground mb-6 leading-relaxed">{errorText}</p>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => void fetchOrder(false)} className="gap-2">
                <RefreshCw className="h-4 w-4" /> {t("shared.retry")}
              </Button>
              <Button onClick={() => navigate("/app/general/consultations?tab=credits&creditTab=orders")}>
                <ShoppingBag className="h-4 w-4 mr-1.5" /> {t("paymentResult.backToOrders")}
              </Button>
            </div>
          </div>
        </PageBody>
      </Page>
    )
  }

  if (!orderDetail) return null

  return (
    <Page>
      {pageHeader}
      <PageBody className="items-center">
        <div className="w-full max-w-xl space-y-6">
          <PaymentStatusHero
            orderDetail={orderDetail}
            pollStopped={pollStopped}
            onRestartPolling={() => {
              setPollStopped(false)
              setPollCount(0)
              void fetchOrder(false)
            }}
          />
          <PaymentOrderSummaryCard orderDetail={orderDetail} />
          <PaymentResultActions
            orderDetail={orderDetail}
            isCancelling={isCancelling}
            onRecheck={() => void fetchOrder(false)}
            onCancel={() => void handleCancelOrder()}
            onBackToWallet={() => navigate("/app/general/consultations?tab=credits")}
            onViewOrderHistory={() =>
              navigate("/app/general/consultations?tab=credits&creditTab=orders")
            }
          />
        </div>
      </PageBody>
    </Page>
  )
}
