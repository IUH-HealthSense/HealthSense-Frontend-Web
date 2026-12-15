import { useEffect, useRef, useState } from "react"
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
import { useCreditOrderVerification } from "../hooks/use-credit-order-verification"
import { PaymentUnverifiedNotice } from "../components/payment-unverified-notice"
import { useTranslation } from "react-i18next"
import { useCreditOrderRecovery } from "../hooks/use-credit-order-recovery"
import { RecoveryNotice } from "../components/pending-orders-recovery"
import type { TFunction } from "i18next"

const TERMINAL_CLEANUP_STATUSES = new Set(["PAID", "CANCELLED", "EXPIRED", "REQUIRES_REVIEW"])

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
  const stored = getStoredPendingPayment(userId)
  if (stored && String(stored.orderId) !== String(data.order.id)) return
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
    clearStoredPendingPayment(userId, String(data.order.id))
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
}: {
  orderDetail: CreditOrderDetail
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

        <p className="text-xs text-primary-700">{t("paymentResult.pending.polling")}</p>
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
        <span className="text-muted-foreground">{t("verification.packageCredits")}</span>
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
  verificationReady,
  onRecheck,
  onCancel,
  onBackToWallet,
  onViewOrderHistory,
}: {
  orderDetail: CreditOrderDetail
  isCancelling: boolean
  verificationReady: boolean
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
            disabled={!verificationReady || isCancelling}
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
            disabled={isCancelling || !verificationReady}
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
  const [searchParams, setSearchParams] = useSearchParams()
  const { toast } = useToast()

  const userSession = useAuthStore((state) => state.userSession)
  const userId = userSession?.userId ? String(userSession.userId) : ""

  const [isCancelling, setIsCancelling] = useState(false)
  const cancelLock = useRef(false)
  const refreshed = useRef(new Set<string>())
  const pendingPayment = userId ? getStoredPendingPayment(userId) : null
  // A return URL identifies this transaction; an unrelated cached order must
  // never take precedence. Multiple pending orders require an explicit choice.
  const urlOrderId = searchParams.get("orderId")
  const cachedOrderId = pendingPayment?.userId === userId ? pendingPayment.orderId : null
  const orderCode = searchParams.get("orderCode")
  const recovery = useCreditOrderRecovery(!urlOrderId && (Boolean(orderCode) || !cachedOrderId), orderCode)
  // A gateway code identifies its own order; an unrelated local pointer cannot override it.
  const activeOrderId = urlOrderId || (orderCode ? recovery.data?.orderId : cachedOrderId || recovery.data?.orderId) || null
  useEffect(() => {
    if (urlOrderId || !activeOrderId) return
    setSearchParams(previous => {
      const next = new URLSearchParams(previous)
      next.set("orderId", activeOrderId)
      return next
    }, { replace: true })
  }, [urlOrderId, activeOrderId, setSearchParams])
  const verification = useCreditOrderVerification(activeOrderId, data => {
    syncPaymentStorage(userId, data)
    const key = `${userId}:${data.order.id}`
    if (data.order.status === "PAID" && !refreshed.current.has(key)) {
      refreshed.current.add(key)
      window.dispatchEvent(new CustomEvent("credits:refresh"))
      toast({ title: t("paymentResult.toast.paidTitle"),
        description: t("paymentResult.toast.paidDescription", { count: data.order.creditQuantity }) })
    }
  })
  const orderDetail = verification.data
  const checking = verification.phase === "checking"
  const verified = verification.phase === "verified"

  const handleCancelOrder = async () => {
    if (!activeOrderId || cancelLock.current || !verified) return
    cancelLock.current = true
    setIsCancelling(true)
    try {
      const updated = (await creditsApi.cancelOrder(activeOrderId)).data
      if (String(updated.order.id) !== activeOrderId) { verification.uncertain(); return }
      if (!verification.accept(updated)) return
      if (updated.order.status !== "PAID") {
        const info = getCancelToastInfo(updated.order.status, t)
        toast({ title: info.title, description: info.description })
      }
    } catch {
      // A lost cancellation response is not proof that cancellation failed.
      // Re-read the order; never repeat the cancellation POST automatically.
      verification.uncertain()
    } finally {
      cancelLock.current = false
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

  if (!activeOrderId) return <Page>{pageHeader}<PageBody>
    <RecoveryNotice recovery={recovery} onOpen={id => setSearchParams(previous => {
      const next = new URLSearchParams(previous); next.set("orderId", id); return next
    })} />
    {recovery.phase === "verified" && !recovery.data?.candidates.length && <p>{t("verification.missingOrder")}</p>}
    <Button onClick={() => navigate("/app/general/consultations?tab=credits&creditTab=orders")}>{t("paymentResult.backToOrders")}</Button>
  </PageBody></Page>

  if (!orderDetail) return <Page>{pageHeader}<PageBody>
    <PaymentUnverifiedNotice checking={checking} hasPrevious={false} onCheck={() => void verification.check()} />
    <Button variant="outline" onClick={() => navigate("/app/general/consultations?tab=credits&creditTab=orders")}>{t("paymentResult.backToOrders")}</Button>
  </PageBody></Page>


  return (
    <Page>
      {pageHeader}
      <PageBody className="items-center">
        <div className="w-full max-w-xl space-y-6">
          {verified ? <PaymentStatusHero orderDetail={orderDetail} />
            : <PaymentUnverifiedNotice checking={checking} hasPrevious onCheck={() => void verification.check()} />}
          <PaymentOrderSummaryCard orderDetail={orderDetail} />
          <PaymentResultActions
            orderDetail={orderDetail}
            isCancelling={isCancelling}
            verificationReady={verified}
            onRecheck={() => void verification.check()}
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
