import { useEffect, useState, useRef, useCallback } from "react"
import { Clock, AlertCircle, CheckCircle2, RefreshCw, XCircle } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { consultationApi } from "@/services"
import type { ConsultationSessionItem, ContinuationDecisionResponse } from "@/types/consultation"

interface SessionContinuationBannerProps {
  session: ConsultationSessionItem
  isDoctor: boolean
  isMember: boolean
  onSessionRefreshed: () => void
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00"
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`
}

function readError(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || fallback
}

function resolveDecisionError(error: unknown, t: TFunction<"consultation">): string {
  const code = (error as { response?: { data?: { code?: number | string } } })?.response?.data?.code
  const errorKeyByCode: Record<number, string> = {
    4031: "chat.continuation.errors.blockNotEnded",
    4032: "chat.continuation.errors.graceExpired",
    4033: "chat.continuation.errors.decisionLocked",
    4034: "chat.continuation.errors.stateChanged",
  }
  const key = typeof code === "number" ? errorKeyByCode[code] : undefined
  return key ? t(key) : readError(error, t("chat.continuation.errors.submitFailed"))
}

function shouldRefreshAfterContinuationFetch(
  data: ContinuationDecisionResponse,
  sessionRound: number | undefined
): boolean {
  const statusChanged = Boolean(data.sessionStatus && data.sessionStatus !== "ACTIVE")
  const roundIncremented = typeof data.round === "number" && data.round > (sessionRound || 0)
  return statusChanged || roundIncremented
}

function ActiveBlockBanner({ round, remainingMs }: { round: number; remainingMs: number }) {
  const { t } = useTranslation("consultation")
  return (
    <div className="flex items-center justify-between px-4 py-2 bg-muted/40 border-b border-border/60 text-xs">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Clock className="w-3.5 h-3.5 text-primary" />
        <span>{t("chat.continuation.blockTime", { round })}</span>
        <span className="font-mono font-semibold text-foreground">{formatCountdown(remainingMs)}</span>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/20">
          {t("chat.continuation.blockBadge")}
        </Badge>
      </div>
    </div>
  )
}

function GraceDecisionStatus({
  myDecision,
  isGraceExpired,
}: {
  myDecision?: string
  isGraceExpired: boolean
}) {
  const { t } = useTranslation("consultation")
  if (myDecision === "CONTINUE") {
    return (
      <span className="flex items-center gap-1.5 text-success-700 font-medium">
        <CheckCircle2 className="w-4 h-4" />
        {t("chat.continuation.waitingOther")}
      </span>
    )
  }
  if (myDecision === "STOP") {
    return (
      <span className="flex items-center gap-1.5 text-slate-600 font-medium">
        <XCircle className="w-4 h-4" />
        {t("chat.continuation.stopping")}
      </span>
    )
  }
  if (isGraceExpired) {
    return <span className="text-destructive font-medium">{t("chat.continuation.graceExpiredUpdating")}</span>
  }
  return <span className="text-muted-foreground text-[11px]">{t("chat.continuation.confirmBeforeExpiry")}</span>
}

function ContinuationGraceBanner({
  graceRemainingMs,
  myDecision,
  isGraceExpired,
  actionLoading,
  onDecision,
}: {
  graceRemainingMs: number
  myDecision?: string
  isGraceExpired: boolean
  actionLoading: boolean
  onDecision: (decision: "CONTINUE" | "STOP") => void
}) {
  const { t } = useTranslation("consultation")
  const isButtonsDisabled = isGraceExpired || actionLoading || myDecision === "CONTINUE" || myDecision === "STOP"
  const showButtons = myDecision === "PENDING" && !isGraceExpired

  return (
    <div className="flex flex-col gap-2 p-4 bg-warning-50 border-b border-warning-200 text-warning-950 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-warning-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-semibold text-sm">{t("chat.continuation.endedTitle")}</h4>
            <p className="text-xs text-warning-800 mt-0.5">{t("chat.continuation.endedDescription")}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-200/60 text-warning-900 font-mono text-xs font-medium shrink-0">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatCountdown(graceRemainingMs)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-warning-200/60 mt-1">
        <div className="text-xs">
          <GraceDecisionStatus myDecision={myDecision} isGraceExpired={isGraceExpired} />
        </div>
        {showButtons && (
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="h-8 border-warning-300 hover:bg-warning-100/50 text-warning-900 text-xs"
              disabled={isButtonsDisabled}
              onClick={() => onDecision("STOP")}
            >
              {t("chat.continuation.stop")}
            </Button>
            <Button
              variant="default"
              size="sm"
              className="h-8 bg-success-600 hover:bg-success-700 text-white text-xs gap-1.5"
              disabled={isButtonsDisabled}
              onClick={() => onDecision("CONTINUE")}
            >
              {actionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
              {t("chat.continuation.continue")}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

function CheckingContinuationBanner({ onRefresh }: { onRefresh: () => void }) {
  const { t } = useTranslation("consultation")
  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-warning-50/70 border-b border-warning-200/50 text-xs text-warning-900">
      <div className="flex items-center gap-2">
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-warning-600" />
        <span>{t("chat.continuation.checking")}</span>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 text-[11px] px-2 text-warning-800 hover:text-warning-950"
        onClick={onRefresh}
      >
        {t("chat.continuation.refresh")}
      </Button>
    </div>
  )
}

export function SessionContinuationBanner({
  session,
  isDoctor,
  isMember: _isMember,
  onSessionRefreshed,
}: SessionContinuationBannerProps) {
  const { toast } = useToast()
  const { t } = useTranslation("consultation")
  const isQueueV1 = session.flowType === "QUEUE_DISPATCH_V1"
  const isActive = session.status === "ACTIVE"

  const [currentTime, setCurrentTime] = useState<number>(() => Date.now())
  const [continuation, setContinuation] = useState<ContinuationDecisionResponse | null>(null)
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => {
    if (!isQueueV1 || !isActive) return
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [isQueueV1, isActive])

  const endsAtMs = session.endsAt ? new Date(session.endsAt).getTime() : 0
  const isBlockEnded = endsAtMs > 0 && currentTime >= endsAtMs
  const graceExpiresAtMs = continuation?.graceExpiresAt ? new Date(continuation.graceExpiresAt).getTime() : 0
  const isGraceExpired = graceExpiresAtMs > 0 && currentTime >= graceExpiresAtMs

  const onSessionRefreshedRef = useRef(onSessionRefreshed)
  useEffect(() => {
    onSessionRefreshedRef.current = onSessionRefreshed
  }, [onSessionRefreshed])

  const fetchCurrentContinuation = useCallback(async () => {
    if (!isQueueV1 || !isActive) return
    try {
      const res = await consultationApi.getCurrentContinuation(session.id)
      if (!res.data) {
        setContinuation(null)
        return
      }
      setContinuation(res.data)
      if (shouldRefreshAfterContinuationFetch(res.data, session.continuationRound)) {
        onSessionRefreshedRef.current()
      }
    } catch {
      // Ignore transient errors, will retry in polling
    }
  }, [isQueueV1, isActive, session.id, session.continuationRound])

  useEffect(() => {
    if (!isQueueV1 || !isActive || !isBlockEnded) return
    void fetchCurrentContinuation()
    const interval = setInterval(() => void fetchCurrentContinuation(), 4000)
    return () => clearInterval(interval)
  }, [isQueueV1, isActive, isBlockEnded, fetchCurrentContinuation])

  const hasTriggeredGraceExpireRefresh = useRef(false)
  useEffect(() => {
    if (isGraceExpired && !hasTriggeredGraceExpireRefresh.current) {
      hasTriggeredGraceExpireRefresh.current = true
      onSessionRefreshedRef.current()
    } else if (!isGraceExpired) {
      hasTriggeredGraceExpireRefresh.current = false
    }
  }, [isGraceExpired])

  if (!isQueueV1 || !isActive) {
    return null
  }

  const handleDecision = async (decision: "CONTINUE" | "STOP") => {
    if (!continuation || actionLoading) return
    setActionLoading(true)
    try {
      const res = await consultationApi.submitContinuationDecision(session.id, continuation.round, { decision })
      setContinuation(res.data)
      onSessionRefreshedRef.current()
      const toastKey =
        decision === "STOP" ? "chat.continuation.stopChosenToast" : "chat.continuation.continueChosenToast"
      toast({ description: t(toastKey) })
    } catch (error: unknown) {
      toast({ variant: "destructive", description: resolveDecisionError(error, t) })
      onSessionRefreshedRef.current()
    } finally {
      setActionLoading(false)
    }
  }

  if (!isBlockEnded) {
    return (
      <ActiveBlockBanner
        round={session.continuationRound || 0}
        remainingMs={Math.max(0, endsAtMs - currentTime)}
      />
    )
  }

  if (continuation) {
    const myDecision = isDoctor ? continuation.doctorDecision : continuation.memberDecision
    return (
      <ContinuationGraceBanner
        graceRemainingMs={Math.max(0, graceExpiresAtMs - currentTime)}
        myDecision={myDecision}
        isGraceExpired={isGraceExpired}
        actionLoading={actionLoading}
        onDecision={(decision) => void handleDecision(decision)}
      />
    )
  }

  return (
    <CheckingContinuationBanner
      onRefresh={() => {
        void fetchCurrentContinuation()
        onSessionRefreshedRef.current()
      }}
    />
  )
}
