import { useEffect, useRef, type ReactNode } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { ShieldAlert, CheckCircle2, Clock, XCircle, AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import i18n, { currentIntlLocale } from "@/lib/i18n"
import { consultationApi } from "@/services"
import { useAuthStore } from "@/stores/auth-store"
import { usePaymentVerification } from "../credits/hooks/use-payment-verification"
import { PaymentUnverifiedNotice } from "../credits/components/payment-unverified-notice"
import type {
  ConsultationPaymentResponse,
  ConsultationPaymentAttemptItem,
  ConsultationRenewalResponse,
} from "@/types/consultation"

type PaymentKind = "initial" | "renewal"

type PaymentTxSummary = {
  orderCode?: string | number | null
  amount?: number | null
  currency?: string | null
}

type PaymentLoadResult =
  | { outcome: "ok"; initialPayment?: ConsultationPaymentResponse; renewalAttempt?: ConsultationPaymentAttemptItem | null; renewalInfo?: ConsultationRenewalResponse | null }
  | { outcome: "not_found" }
  | { outcome: "error"; errorText: string }

function readError(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || fallback
}

function isNotFoundError(error: unknown) {
  const anyErr = error as { response?: { status?: number } }
  return anyErr?.response?.status === 404
}

function clearPendingPaymentStorage() {
  localStorage.removeItem("healthsense.pendingPaymentType")
  localStorage.removeItem("healthsense.pendingPaymentRequestId")
  localStorage.removeItem("healthsense.pendingPaymentRenewalId")
  localStorage.removeItem("healthsense.pendingPaymentSessionId")
}

function resolvePaymentTarget(searchParams: URLSearchParams) {
  const paramRenewalId = searchParams.get("renewalId") || searchParams.get("renId")
  const paramRequestId = searchParams.get("requestId") || searchParams.get("reqId")
  const storedPaymentType = localStorage.getItem("healthsense.pendingPaymentType")
  const isRenewal = paramRenewalId ? true : paramRequestId ? false : storedPaymentType === "renewal"
  const targetRenewalId = paramRenewalId || localStorage.getItem("healthsense.pendingPaymentRenewalId")
  const targetRequestId = paramRequestId || localStorage.getItem("healthsense.pendingPaymentRequestId")
  const targetSessionId = searchParams.get("sessionId") || localStorage.getItem("healthsense.pendingPaymentSessionId")
  const activeId = isRenewal ? targetRenewalId : targetRequestId
  const explicitId = isRenewal ? paramRenewalId : paramRequestId
  const identity = activeId ? `consultation:${isRenewal ? "renewal" : "initial"}:${activeId}:${targetSessionId ?? ""}` : null
  return { isRenewal, targetRenewalId, targetSessionId, targetRequestId, activeId, explicitId, identity }
}

function resolveRenewalStatus(
  renewalInfo: ConsultationRenewalResponse | null,
  renewalAttempt: ConsultationPaymentAttemptItem | null
) {
  if (renewalInfo?.status === "REQUIRES_REVIEW") return "REQUIRES_REVIEW"
  if (renewalInfo?.status === "PAID") return "PAID"
  return renewalAttempt?.status || renewalInfo?.status
}

async function fetchInitialPaymentResult(reqId: string, signal: AbortSignal): Promise<PaymentLoadResult> {
  try {
    const response = await consultationApi.getConsultationPayment(reqId, signal)
    const data = response.data
    return { outcome: "ok", initialPayment: data }
  } catch (error: unknown) {
    if (isNotFoundError(error)) {
      return { outcome: "not_found" }
    }
    return {
      outcome: "error",
      errorText: readError(error, i18n.t("credits:consultationPaymentResult.errors.checkStatus")),
    }
  }
}

async function fetchRenewalPaymentResult(
  renId: string,
  targetSessionId: string | null,
  signal: AbortSignal,
): Promise<PaymentLoadResult> {
  try {
    const attemptsRes = await consultationApi.getRenewalPaymentAttempts(renId, signal)
    const attempts = attemptsRes.data || []
    const latestAttempt = attempts.length > 0 ? attempts[0] : null

    let matchedRenewal: ConsultationRenewalResponse | null = null
    if (targetSessionId) {
      const renewalsRes = await consultationApi.listSessionRenewals(targetSessionId, signal)
      matchedRenewal = (renewalsRes.data || []).find(r => String(r.id) === String(renId)) ?? null
      if (!matchedRenewal) throw Error("Renewal status could not be verified")
    }
    return { outcome: "ok", renewalAttempt: latestAttempt, renewalInfo: matchedRenewal }
  } catch (error: unknown) {
    if (isNotFoundError(error)) {
      return { outcome: "not_found" }
    }
    return {
      outcome: "error",
      errorText: readError(error, i18n.t("credits:consultationPaymentResult.errors.checkRenewalStatus")),
    }
  }
}

function PaymentResultShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation("credits")
  return (
    <Page>
      <PageHeader
        breadcrumbs={[
          { label: t("paymentResult.breadcrumbs.consultations"), to: "/app/general/consultations" },
          { label: t("paymentResult.title") },
        ]}
        title={t("paymentResult.title")}
      />
      <PageBody className="items-center justify-center text-center">
        <div className="flex flex-col items-center w-full max-w-md">{children}</div>
      </PageBody>
    </Page>
  )
}

function PaymentMissingTargetView({ onBackToList }: { onBackToList: () => void }) {
  const { t } = useTranslation("credits")
  return <PaymentResultShell>
    <ShieldAlert className="h-12 w-12 text-slate-400 mb-4" />
    <h2 className="text-xl font-bold mb-2">{t("consultationPaymentResult.missingTitle")}</h2>
    <p className="mb-6">{t("consultationPaymentResult.missingDescription")}</p>
    <Button onClick={onBackToList}>{t("consultationPaymentResult.backToConsultations")}</Button>
  </PaymentResultShell>
}

type TerminalStatus = "EXPIRED" | "CANCELLED" | "FAILED" | "REQUIRES_REVIEW"

const TERMINAL_STATUS_STYLE: Record<
  TerminalStatus,
  {
    icon: typeof Clock
    iconClass: string
    titleClass: string
    descClass: string
    titleKey: (kind: PaymentKind) => string
    descKey: (kind: PaymentKind) => string
  }
> = {
  EXPIRED: {
    icon: Clock,
    iconClass: "h-16 w-16 text-warning-500 mb-4",
    titleClass: "text-2xl font-bold text-warning-900 mb-2",
    descClass: "text-warning-700/80 mb-8",
    titleKey: (kind) => `consultationPaymentResult.${kind}.expiredTitle`,
    descKey: (kind) => `consultationPaymentResult.${kind}.expiredDescription`,
  },
  CANCELLED: {
    icon: XCircle,
    iconClass: "h-16 w-16 text-slate-500 mb-4",
    titleClass: "text-2xl font-bold text-slate-900 mb-2",
    descClass: "text-slate-600 mb-8",
    titleKey: (kind) => `consultationPaymentResult.${kind}.cancelledTitle`,
    descKey: (kind) => `consultationPaymentResult.${kind}.cancelledDescription`,
  },
  FAILED: {
    icon: XCircle,
    iconClass: "h-16 w-16 text-danger-500 mb-4",
    titleClass: "text-2xl font-bold text-danger-900 mb-2",
    descClass: "text-danger-700/80 mb-8",
    titleKey: (kind) => `consultationPaymentResult.${kind}.failedTitle`,
    descKey: (kind) => `consultationPaymentResult.${kind}.failedDescription`,
  },
  REQUIRES_REVIEW: {
    icon: AlertTriangle,
    iconClass: "h-16 w-16 text-warning-500 mb-4",
    titleClass: "text-2xl font-bold text-warning-900 mb-2",
    descClass: "text-warning-700/80 mb-8",
    titleKey: () => "consultationPaymentResult.reviewTitle",
    descKey: (kind) => `consultationPaymentResult.${kind}.reviewDescription`,
  },
}

function PaymentPaidView({
  kind,
  tx,
  onBackToSession,
}: {
  kind: PaymentKind
  tx?: PaymentTxSummary | null
  onBackToSession: () => void
}) {
  const { t } = useTranslation("credits")
  const isRenewal = kind === "renewal"
  return (
    <PaymentResultShell>
      <CheckCircle2 className="h-16 w-16 text-success-500 mb-4" />
      <h2 className="text-2xl font-bold text-success-900 mb-2">
        {t(isRenewal ? "consultationPaymentResult.renewal.paidTitle" : "consultationPaymentResult.initial.paidTitle")}
      </h2>
      {tx && (
        <p className="text-success-700/80 mb-2">
          {t("consultationPaymentResult.txSummary", {
            code: tx.orderCode,
            amount: tx.amount?.toLocaleString(currentIntlLocale()),
            currency: tx.currency || "VND",
          })}
        </p>
      )}
      <p className="text-muted-foreground text-xs mb-8">
        {t(isRenewal ? "consultationPaymentResult.renewal.paidDescription" : "consultationPaymentResult.initial.paidDescription")}
      </p>
      <Button onClick={onBackToSession} className="w-full bg-success-600 hover:bg-success-700">
        {t(isRenewal ? "consultationPaymentResult.renewal.backToSession" : "consultationPaymentResult.initial.viewMySessions")}
      </Button>
    </PaymentResultShell>
  )
}

function PaymentPendingView({
  kind,
  onRefresh,
  onBackToList,
}: {
  kind: PaymentKind
  onRefresh: () => void
  onBackToList: () => void
}) {
  const { t } = useTranslation("credits")
  const isRenewal = kind === "renewal"
  return (
    <PaymentResultShell>
      <Clock className="h-16 w-16 text-primary-500 mb-4" />
      <h2 className="text-2xl font-bold text-primary-900 mb-2">
        {t(isRenewal ? "consultationPaymentResult.renewal.pendingTitle" : "consultationPaymentResult.initial.pendingTitle")}
      </h2>
      <p className="text-primary-700/80 mb-8">
        {t(isRenewal ? "consultationPaymentResult.renewal.pendingDescription" : "consultationPaymentResult.initial.pendingDescription")}
      </p>
      <Button
        onClick={onRefresh}
        variant="outline"
        className="w-full mb-3 text-primary-600 border-primary-200 bg-primary-50 hover:bg-primary-100"
      >
        <RefreshCw className="mr-2 h-4 w-4" /> {t("consultationPaymentResult.refreshStatus")}
      </Button>
      <Button variant="ghost" onClick={onBackToList} className="w-full">
        <ArrowLeft className="mr-2 h-4 w-4" /> {t("consultationPaymentResult.comeBackLater")}
      </Button>
    </PaymentResultShell>
  )
}

function PaymentTerminalView({
  kind,
  status,
  onBackToSession,
  onBackToList,
}: {
  kind: PaymentKind
  status?: string | null
  onBackToSession: () => void
  onBackToList: () => void
}) {
  const { t } = useTranslation("credits")
  const terminalConfig = status ? TERMINAL_STATUS_STYLE[status as TerminalStatus] : undefined
  if (!terminalConfig) return <PaymentResultShell>{null}</PaymentResultShell>

  const Icon = terminalConfig.icon
  const isRenewal = kind === "renewal"

  return (
    <PaymentResultShell>
      <Icon className={terminalConfig.iconClass} />
      <h2 className={terminalConfig.titleClass}>{t(terminalConfig.titleKey(kind))}</h2>
      <p className={terminalConfig.descClass}>{t(terminalConfig.descKey(kind))}</p>
      <Button onClick={isRenewal ? onBackToSession : onBackToList} variant="outline" className="w-full">
        <ArrowLeft className="mr-2 h-4 w-4" />{" "}
        {t(isRenewal ? "consultationPaymentResult.renewal.toSession" : "consultationPaymentResult.backToConsultations")}
      </Button>
    </PaymentResultShell>
  )
}

function PaymentOutcomeView({
  kind,
  status,
  tx,
  onRefresh,
  onBackToSession,
  onBackToList,
}: {
  kind: PaymentKind
  status?: string | null
  tx?: PaymentTxSummary | null
  onRefresh: () => void
  onBackToSession: () => void
  onBackToList: () => void
}) {
  if (status === "PAID") {
    return <PaymentPaidView kind={kind} tx={tx} onBackToSession={onBackToSession} />
  }
  if (!status || !["PAID", "EXPIRED", "CANCELLED", "FAILED", "REQUIRES_REVIEW"].includes(status)) {
    return <PaymentPendingView kind={kind} onRefresh={onRefresh} onBackToList={onBackToList} />
  }
  return (
    <PaymentTerminalView
      kind={kind}
      status={status}
      onBackToSession={onBackToSession}
      onBackToList={onBackToList}
    />
  )
}

export default function PaymentResultPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const owner = useAuthStore(state => state.userSession?.userId)
  const { isRenewal, targetSessionId, activeId, explicitId, identity } = resolvePaymentTarget(searchParams)
  useEffect(() => {
    if (explicitId || !activeId) return
    setSearchParams(previous => {
      const next = new URLSearchParams(previous)
      next.set(isRenewal ? "renewalId" : "requestId", activeId)
      if (targetSessionId) next.set("sessionId", targetSessionId)
      return next
    }, { replace: true })
  }, [explicitId, activeId, isRenewal, targetSessionId, setSearchParams])
  const refreshed = useRef(new Set<string>())
  const verification = usePaymentVerification({
    identity,
    load: async signal => {
      if (!activeId) throw Error("Missing payment target")
      const result = isRenewal ? await fetchRenewalPaymentResult(activeId, targetSessionId, signal)
        : await fetchInitialPaymentResult(activeId, signal)
      if (result.outcome !== "ok") throw Error("Payment status could not be verified")
      return result
    },
    isPending: data => {
      const status = isRenewal ? resolveRenewalStatus(data.renewalInfo ?? null, data.renewalAttempt ?? null) : data.initialPayment?.status
      return !status || !["PAID", "EXPIRED", "CANCELLED", "FAILED", "REQUIRES_REVIEW"].includes(status)
    },
    onVerified: data => {
      const status = isRenewal ? resolveRenewalStatus(data.renewalInfo ?? null, data.renewalAttempt ?? null) : data.initialPayment?.status
      if (status && ["PAID", "EXPIRED", "CANCELLED", "FAILED", "REQUIRES_REVIEW"].includes(status)) {
        const stored = localStorage.getItem(isRenewal ? "healthsense.pendingPaymentRenewalId" : "healthsense.pendingPaymentRequestId")
        if (stored === activeId) clearPendingPaymentStorage()
      }
      const key = `${owner}:${identity}`
      if (status === "PAID" && !refreshed.current.has(key)) {
        refreshed.current.add(key)
        window.dispatchEvent(new CustomEvent("credits:refresh"))
      }
    },
  })
  const handleBackToList = () => navigate("/app/general/consultations")
  const handleBackToConsultations = () => navigate(targetSessionId
    ? `/app/general/consultations/${targetSessionId}` : "/app/general/consultations?tab=sessions")
  if (!activeId) return <PaymentMissingTargetView onBackToList={handleBackToList} />
  if (verification.phase !== "verified" || !verification.data) return <PaymentResultShell>
    <PaymentUnverifiedNotice checking={verification.phase === "checking"}
      hasPrevious={Boolean(verification.data)} onCheck={() => void verification.check()} />
    <Button variant="outline" onClick={handleBackToList}>{i18n.t("credits:consultationPaymentResult.backToConsultations")}</Button>
  </PaymentResultShell>
  const data = verification.data
  return <PaymentOutcomeView kind={isRenewal ? "renewal" : "initial"}
    status={isRenewal ? resolveRenewalStatus(data.renewalInfo ?? null, data.renewalAttempt ?? null) : data.initialPayment?.status}
    tx={isRenewal ? data.renewalAttempt : data.initialPayment}
    onRefresh={() => void verification.check()}
    onBackToSession={handleBackToConsultations} onBackToList={handleBackToList} />
}
