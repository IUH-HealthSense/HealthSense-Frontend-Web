import { useEffect, useState } from "react"
import { CheckCircle2, FileText, Activity } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"

import { consultationApi } from "@/services"
import type { ConsultationFinalSummaryResponse } from "@/types/consultation"
import { formatDate } from "./shared"
import { SummaryAddendaList } from "./summary-addenda-list"
import { useAppShell } from "@/components/layout/app-shell-context"
import { USER_ROLES } from "@/constants"
import i18n from "@/lib/i18n"
import { DietPrescriptionTab } from "@/pages/app/general/nutrition/components/DietPrescriptionTab"

interface MemberFinalSummaryDialogProps {
  sessionId: string | number
  open: boolean
  onOpenChange: (open: boolean) => void
  isAdminView?: boolean
}

function readError(error: unknown, fallback: string) {
  const err = error as { response?: { status?: number; data?: { message?: string } }; message?: string }
  if (err.response?.status === 403) return i18n.t("consultation:memberFinalSummaryDialog.errors.forbidden")
  return err.response?.data?.message || err.message || fallback
}

function isSummaryNotAvailableError(err: unknown): boolean {
  const apiErr = err as { response?: { status?: number; data?: { code?: number | string; message?: string } } }
  const status = apiErr?.response?.status
  const code = apiErr?.response?.data?.code
  const msg = String(apiErr?.response?.data?.message || "").toLowerCase()
  return (
    status === 404 ||
    code === 3000 ||
    code === "3000" ||
    code === "ENTITY_NOT_FOUND" ||
    msg.includes("has not been finalized")
  )
}

function resolveViewerRoles(effectiveRole: string | undefined, isAdminView: boolean | undefined) {
  const isAdminRole = effectiveRole === USER_ROLES.ADMIN || effectiveRole === USER_ROLES.SUPER_ADMIN
  const isStaff = isAdminView !== undefined ? isAdminView && isAdminRole : isAdminRole
  const isDoctor = effectiveRole === USER_ROLES.DOCTOR
  return { isStaff, isDoctor }
}

function fetchSummaryForRole(sessionId: string | number, isStaff: boolean, isDoctor: boolean) {
  if (isStaff) return consultationApi.getAdminFinalSummary(sessionId)
  if (isDoctor) return consultationApi.getDoctorFinalSummary(sessionId)
  return consultationApi.getMemberFinalSummary(sessionId)
}

function SummarySectionBox({ title, content, emptyFallback }: { title: string; content?: string | null; emptyFallback?: string }) {
  return (
    <div className="space-y-1.5">
      <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      <div className="rounded-md border bg-slate-50 p-4 text-sm text-slate-800 whitespace-pre-wrap">
        {content || (emptyFallback ? <span className="text-slate-400 italic">{emptyFallback}</span> : null)}
      </div>
    </div>
  )
}

function FinalizedSummaryDetails({ summary }: { summary: ConsultationFinalSummaryResponse }) {
  const { t } = useTranslation("consultation")
  const hasRecords = Boolean(summary.referencedHealthRecordIds && summary.referencedHealthRecordIds.length > 0)
  const hasAddenda = Boolean(summary.addenda && summary.addenda.length > 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between rounded-lg border border-success-200 bg-success-50 p-4">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-success-600" />
          <div>
            <p className="font-medium text-success-900">{t("memberFinalSummaryDialog.finalized.title")}</p>
            <p className="text-sm text-success-700">
              {t("memberFinalSummaryDialog.finalized.at", { time: formatDate(summary.finalizedAt) || "-" })}
            </p>
          </div>
        </div>
        <Badge className="bg-success-600 hover:bg-success-700">{t("memberFinalSummaryDialog.finalized.badge")}</Badge>
      </div>

      <div className="space-y-4">
        <SummarySectionBox
          title={t("memberFinalSummaryDialog.sections.summary")}
          content={summary.summary}
          emptyFallback={t("memberFinalSummaryDialog.sections.noContent")}
        />
        {summary.observations && (
          <SummarySectionBox title={t("memberFinalSummaryDialog.sections.observations")} content={summary.observations} />
        )}
        {summary.recommendations && (
          <SummarySectionBox title={t("memberFinalSummaryDialog.sections.recommendations")} content={summary.recommendations} />
        )}
        {summary.followUpRecommendation && (
          <SummarySectionBox title={t("memberFinalSummaryDialog.sections.followUp")} content={summary.followUpRecommendation} />
        )}

        {hasRecords && (
          <div className="space-y-1.5 pt-2 border-t">
            <h4 className="text-sm font-semibold text-slate-900">{t("memberFinalSummaryDialog.sections.referencedRecords")}</h4>
            <div className="flex flex-wrap gap-2">
              {summary.referencedHealthRecordIds!.map((recId) => (
                <Badge key={recId} variant="secondary" className="text-xs py-1 px-2.5 gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  {t("memberFinalSummaryDialog.sections.recordLabel", { id: recId })}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {hasAddenda && (
          <div className="space-y-2.5 pt-3 border-t">
            <h4 className="text-sm font-semibold text-warning-900 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-warning-600" />
              {t("memberFinalSummaryDialog.sections.addenda", { count: summary.addenda!.length })}
            </h4>
            <SummaryAddendaList
              addenda={summary.addenda!}
              formatReason={(reason) => t("memberFinalSummaryDialog.sections.reason", { reason })}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function MemberFinalSummaryBody({
  loading,
  errorMsg,
  summary,
  isStaff,
}: {
  loading: boolean
  errorMsg: string | null
  summary: ConsultationFinalSummaryResponse | null
  isStaff: boolean
}) {
  const { t } = useTranslation("consultation")

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    )
  }

  if (errorMsg) {
    return <div className="rounded-md bg-danger-50 p-4 text-sm text-danger-700">{errorMsg}</div>
  }

  if (!summary || summary.status !== "FINALIZED") {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <Activity className="h-12 w-12 text-muted-foreground/40 mb-3" />
        <p className="text-foreground font-medium">{t("memberFinalSummaryDialog.pending.title")}</p>
        <p className="text-sm text-muted-foreground mt-1.5 max-w-sm">
          {isStaff
            ? t("memberFinalSummaryDialog.pending.staffDescription")
            : t("memberFinalSummaryDialog.pending.memberDescription")}
        </p>
      </div>
    )
  }

  return <FinalizedSummaryDetails summary={summary} />
}

export function MemberFinalSummaryDialog({
  sessionId,
  open,
  onOpenChange,
  isAdminView,
}: MemberFinalSummaryDialogProps) {
  const { t } = useTranslation("consultation")
  const { effectiveRole } = useAppShell()
  const { isStaff, isDoctor } = resolveViewerRoles(effectiveRole, isAdminView)

  const [summary, setSummary] = useState<ConsultationFinalSummaryResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !sessionId) {
      setSummary(null)
      setErrorMsg(null)
      return
    }

    setLoading(true)
    setErrorMsg(null)

    fetchSummaryForRole(sessionId, isStaff, isDoctor)
      .then((res) => setSummary(res.data))
      .catch((err) => {
        if (isSummaryNotAvailableError(err)) {
          setSummary(null)
          setErrorMsg(null)
        } else {
          setErrorMsg(readError(err, t("memberFinalSummaryDialog.errors.loadFailed")))
        }
      })
      .finally(() => setLoading(false))
  }, [sessionId, open, isStaff, isDoctor, t])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-w-3xl max-h-[calc(100dvh-2rem)] flex-col overflow-hidden">
        <DialogHeader className="shrink-0 pr-8">
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            {t("memberFinalSummaryDialog.title", { id: sessionId })}
          </DialogTitle>
        </DialogHeader>

        <div className="min-h-0 min-w-0 flex-auto space-y-5 overflow-y-auto overscroll-contain py-2 pr-2">
          <MemberFinalSummaryBody loading={loading} errorMsg={errorMsg} summary={summary} isStaff={isStaff} />
          {open && Boolean(sessionId) && effectiveRole === USER_ROLES.MEMBER && (
            <DietPrescriptionTab inSummary />
          )}
        </div>

        <DialogFooter className="mt-2 shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("memberFinalSummaryDialog.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
