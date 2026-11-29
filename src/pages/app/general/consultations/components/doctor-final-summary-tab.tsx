import { useCallback, useEffect, useState, useRef } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { AlertCircle, CheckCircle2, Save, Info, PlusCircle, FileText, Activity, Clock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import i18n from "@/lib/i18n"
import { consultationApi } from "@/services"
import type {
  ConsultationFinalSummaryResponse,
  ConsultationStatus,
  DoctorScopedHealthRecordResponse,
  DoctorDispatchStatusResponse,
  FinalSummaryClosureStatus,
  ConsultationFlowType,
} from "@/types/consultation"
import { formatDate, canEditFinalSummaryDraft, canFinalizeFinalSummary } from "./shared"
import { SummaryAddendaList } from "./summary-addenda-list"

interface DoctorFinalSummaryTabProps {
  sessionId: string | number
  sessionStatus: ConsultationStatus
  meaningfulCareOccurred?: boolean | null
  flowType?: ConsultationFlowType | null
  summaryDueAt?: string | null
  summaryClosureStatus?: FinalSummaryClosureStatus | null
  onFinalized?: () => void
}

interface SummaryDraftFields {
  summaryText: string
  observations: string
  recommendations: string
  followUpRecommendation: string
}

const EMPTY_DRAFT: SummaryDraftFields = {
  summaryText: "",
  observations: "",
  recommendations: "",
  followUpRecommendation: "",
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00"
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`
}

function readError(error: unknown, fallback: string) {
  const err = error as { response?: { status?: number; data?: { message?: string } }; message?: string }
  if (err.response?.status === 403) return i18n.t("consultation:finalSummaryTab.errors.forbidden")
  return err.response?.data?.message || err.message || fallback
}

function isEntityNotFoundError(err: unknown): boolean {
  const apiErr = err as { response?: { status?: number; data?: { code?: string | number } } }
  return apiErr?.response?.status === 404 || apiErr?.response?.data?.code === "ENTITY_NOT_FOUND"
}

function isRecordUnavailableCode(error: unknown): boolean {
  const errCode = (error as { response?: { data?: { code?: number | string } } })?.response?.data?.code
  return errCode === 4002 || errCode === "4002"
}

function buildFinalSummaryPayload(draft: SummaryDraftFields, validIds: (string | number)[]) {
  return {
    summary: draft.summaryText.trim(),
    observations: draft.observations.trim() || null,
    recommendations: draft.recommendations.trim() || null,
    followUpRecommendation: draft.followUpRecommendation.trim() || null,
    referencedHealthRecordIds: validIds.length > 0 ? validIds : null,
  }
}

function filterValidRecordIds(
  selectedIds: (string | number)[],
  scopedRecords: DoctorScopedHealthRecordResponse[]
): (string | number)[] {
  const validScopedSet = new Set(scopedRecords.map((r) => String(r.record?.id)))
  return selectedIds.filter((id) => validScopedSet.has(String(id)))
}

function toDraftFields(data: ConsultationFinalSummaryResponse): SummaryDraftFields {
  return {
    summaryText: data.summary || "",
    observations: data.observations || "",
    recommendations: data.recommendations || "",
    followUpRecommendation: data.followUpRecommendation || "",
  }
}

function getOverdueDispatchMessage(
  dispatchStatus: DoctorDispatchStatusResponse["dispatchStatus"] | undefined,
  t: TFunction<"consultation">
): string {
  if (dispatchStatus === "UNAVAILABLE") return t("finalSummaryTab.overdue.unavailable")
  if (dispatchStatus === "AVAILABLE") return t("finalSummaryTab.overdue.available")
  if (dispatchStatus === "BUSY") return t("finalSummaryTab.overdue.busy")
  return t("finalSummaryTab.overdue.released")
}

function getFinalizeDispatchToast(
  dispatchStatus: DoctorDispatchStatusResponse["dispatchStatus"] | undefined,
  t: TFunction<"consultation">
): string {
  if (dispatchStatus === "AVAILABLE") return t("finalSummaryTab.toast.finalizedAvailable")
  if (dispatchStatus === "UNAVAILABLE") return t("finalSummaryTab.toast.finalizedUnavailable")
  return t("finalSummaryTab.toast.finalized")
}

function resolveSessionStatusNotice(
  sessionStatus: ConsultationStatus,
  meaningfulCareOccurred: boolean | null | undefined,
  t: TFunction<"consultation">
): { tone: "info" | "warning"; text: string } | null {
  if (sessionStatus === "ACTIVE") {
    return { tone: "info", text: t("finalSummaryTab.notices.activeDraft") }
  }
  if (sessionStatus === "CANCELLED" && meaningfulCareOccurred) {
    return { tone: "info", text: t("finalSummaryTab.notices.cancelledWithCare") }
  }
  if (sessionStatus === "CANCELLED") {
    return { tone: "warning", text: t("finalSummaryTab.notices.cancelledNoCare") }
  }
  if (sessionStatus === "SCHEDULED" || sessionStatus === "EXPIRED") {
    return { tone: "warning", text: t("finalSummaryTab.notices.invalidStatus", { status: sessionStatus }) }
  }
  return null
}

async function fetchSummaryAndScopedRecords(sessionId: string | number, t: TFunction<"consultation">) {
  const [summaryRes, recordsRes] = await Promise.allSettled([
    consultationApi.getDoctorFinalSummary(sessionId),
    consultationApi.getDoctorScopedRecords(sessionId, { page: 1, size: 50 }),
  ])

  const records = recordsRes.status === "fulfilled" ? recordsRes.value.data.content || [] : null
  if (summaryRes.status === "fulfilled") {
    return { records, summary: summaryRes.value.data, notFound: false, error: null }
  }
  if (isEntityNotFoundError(summaryRes.reason)) {
    return { records, summary: null, notFound: true, error: null }
  }
  return { records, summary: null, notFound: false, error: readError(summaryRes.reason, t("finalSummaryTab.errors.loadFailed")) }
}

async function fetchLatestDispatchStatus(flowType?: ConsultationFlowType | null) {
  if (flowType !== "QUEUE_DISPATCH_V1") return null
  try {
    const res = await consultationApi.getDoctorDispatchStatus()
    return res.data
  } catch {
    return null
  }
}

function QueueDeadlineBanner({
  isSummaryOverdue,
  summaryDueAt,
  countdownMs,
  latestDispatchStatus,
}: {
  isSummaryOverdue: boolean
  summaryDueAt?: string | null
  countdownMs: number
  latestDispatchStatus: DoctorDispatchStatusResponse | null
}) {
  const { t } = useTranslation("consultation")

  if (isSummaryOverdue) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-danger-200 bg-danger-50 p-4 text-xs">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-danger-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-danger-900 text-sm">{t("finalSummaryTab.overdue.title", { count: 10 })}</p>
            <p className="text-xs text-danger-700 mt-1">
              {getOverdueDispatchMessage(latestDispatchStatus?.dispatchStatus, t)}{" "}
              {t("finalSummaryTab.overdue.lateFinalizeHint")}
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (!summaryDueAt) return null

  return (
    <div className="flex items-center justify-between rounded-lg border border-warning-200 bg-warning-50 p-4">
      <div className="flex items-center gap-3">
        <Clock className="h-5 w-5 text-warning-600 shrink-0" />
        <div>
          <p className="font-medium text-warning-900 text-sm">{t("finalSummaryTab.deadline.title")}</p>
          <p className="text-xs text-warning-700 mt-0.5">{t("finalSummaryTab.deadline.description", { count: 10 })}</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-warning-200/80 text-warning-900 font-mono text-xs font-bold shrink-0">
        <Clock className="w-3.5 h-3.5" />
        <span>{formatCountdown(countdownMs)}</span>
      </div>
    </div>
  )
}

function SummaryStatusBanners({
  isFinalized,
  finalizedAt,
  flowType,
  sessionStatus,
  meaningfulCareOccurred,
  isSummaryOverdue,
  summaryDueAt,
  countdownMs,
  latestDispatchStatus,
}: {
  isFinalized: boolean
  finalizedAt?: string | null
  flowType?: ConsultationFlowType | null
  sessionStatus: ConsultationStatus
  meaningfulCareOccurred?: boolean | null
  isSummaryOverdue: boolean
  summaryDueAt?: string | null
  countdownMs: number
  latestDispatchStatus: DoctorDispatchStatusResponse | null
}) {
  const { t } = useTranslation("consultation")

  if (isFinalized) {
    return (
      <div className="flex items-center justify-between rounded-lg border border-success-200 bg-success-50 p-4">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-5 w-5 text-success-600 shrink-0" />
          <div>
            <p className="font-medium text-success-900">{t("finalSummaryTab.finalizedBanner.title")}</p>
            <p className="text-xs text-success-700">
              {t("finalSummaryTab.finalizedBanner.finalizedAt", { date: formatDate(finalizedAt) || "-" })}
            </p>
          </div>
        </div>
        <Badge className="bg-success-600 hover:bg-success-700 shrink-0">{t("finalSummaryTab.finalizedBadge")}</Badge>
      </div>
    )
  }

  const showQueueDeadline = flowType === "QUEUE_DISPATCH_V1" && sessionStatus === "COMPLETED"
  const notice = resolveSessionStatusNotice(sessionStatus, meaningfulCareOccurred, t)

  return (
    <>
      {showQueueDeadline && (
        <QueueDeadlineBanner
          isSummaryOverdue={isSummaryOverdue}
          summaryDueAt={summaryDueAt}
          countdownMs={countdownMs}
          latestDispatchStatus={latestDispatchStatus}
        />
      )}
      {notice && (
        <div
          className={
            notice.tone === "info"
              ? "flex items-start gap-2 rounded-md bg-primary-50 p-3 text-xs text-primary-700"
              : "flex items-start gap-2 rounded-md bg-warning-50 p-3 text-xs text-warning-700"
          }
        >
          {notice.tone === "info" ? (
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <p>{notice.text}</p>
        </div>
      )}
    </>
  )
}

function SummaryFieldInput({
  id,
  label,
  requiredMark,
  placeholder,
  value,
  isEditable,
  editMinHeight,
  readMinHeight,
  onChange,
}: {
  id: string
  label: string
  requiredMark?: string
  placeholder: string
  value: string
  isEditable: boolean
  editMinHeight: string
  readMinHeight: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("consultation")
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-slate-700">
        {label} {requiredMark ? <span className="text-danger-500">{requiredMark}</span> : null}
      </label>
      {isEditable ? (
        <Textarea
          id={id}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${editMinHeight} text-xs`}
        />
      ) : (
        <div className={`rounded-md border bg-slate-50 p-3 text-xs whitespace-pre-wrap ${readMinHeight}`}>
          {value || <span className="text-slate-400 italic">{t("finalSummaryTab.fields.noData")}</span>}
        </div>
      )}
    </div>
  )
}

function SummaryFormFields({
  draft,
  isEditable,
  isFinalized,
  onUpdateField,
}: {
  draft: SummaryDraftFields
  isEditable: boolean
  isFinalized: boolean
  onUpdateField: (field: keyof SummaryDraftFields, value: string) => void
}) {
  const { t } = useTranslation("consultation")
  const finalizeMark = isFinalized ? "" : t("finalSummaryTab.fields.requiredOnFinalize")

  return (
    <>
      <SummaryFieldInput
        id="final-summary-text"
        label={t("finalSummaryTab.fields.summary.label")}
        requiredMark="*"
        placeholder={t("finalSummaryTab.fields.summary.placeholder")}
        value={draft.summaryText}
        isEditable={isEditable}
        editMinHeight="min-h-[90px]"
        readMinHeight="min-h-[70px]"
        onChange={(v) => onUpdateField("summaryText", v)}
      />
      <SummaryFieldInput
        id="final-summary-observations"
        label={t("finalSummaryTab.fields.observations.label")}
        requiredMark={finalizeMark}
        placeholder={t("finalSummaryTab.fields.observations.placeholder")}
        value={draft.observations}
        isEditable={isEditable}
        editMinHeight="min-h-[70px]"
        readMinHeight="min-h-[50px]"
        onChange={(v) => onUpdateField("observations", v)}
      />
      <SummaryFieldInput
        id="final-summary-recommendations"
        label={t("finalSummaryTab.fields.recommendations.label")}
        requiredMark={finalizeMark}
        placeholder={t("finalSummaryTab.fields.recommendations.placeholder")}
        value={draft.recommendations}
        isEditable={isEditable}
        editMinHeight="min-h-[70px]"
        readMinHeight="min-h-[50px]"
        onChange={(v) => onUpdateField("recommendations", v)}
      />
      <SummaryFieldInput
        id="final-summary-followup"
        label={t("finalSummaryTab.fields.followUp.label")}
        placeholder={t("finalSummaryTab.fields.followUp.placeholder")}
        value={draft.followUpRecommendation}
        isEditable={isEditable}
        editMinHeight="min-h-[60px]"
        readMinHeight="min-h-[50px]"
        onChange={(v) => onUpdateField("followUpRecommendation", v)}
      />
    </>
  )
}

function ReferencedRecordsSelector({
  isEditable,
  scopedRecords,
  selectedRecordIds,
  onToggleRecord,
}: {
  isEditable: boolean
  scopedRecords: DoctorScopedHealthRecordResponse[]
  selectedRecordIds: (string | number)[]
  onToggleRecord: (recordId: string | number) => void
}) {
  const { t } = useTranslation("consultation")
  const validScopedRecords = scopedRecords.filter((item) => Boolean(item.record))

  return (
    <div className="space-y-2 pt-2 border-t">
      <div className="text-xs font-semibold text-slate-700 flex items-center justify-between">
        <span>{t("finalSummaryTab.records.title", { count: selectedRecordIds.length })}</span>
        {isEditable && <span className="text-[11px] font-normal text-muted-foreground">{t("finalSummaryTab.records.hint")}</span>}
      </div>

      {isEditable ? (
        validScopedRecords.length === 0 ? (
          <p className="text-xs text-muted-foreground italic">{t("finalSummaryTab.records.emptyScope")}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
            {validScopedRecords.map((item) => {
              const rec = item.record
              const isChecked = selectedRecordIds.some((id) => String(id) === String(rec.id))
              return (
                <div
                  key={rec.id}
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.preventDefault()
                    onToggleRecord(rec.id)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      onToggleRecord(rec.id)
                    }
                  }}
                  className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    isChecked ? "bg-primary/5 border-primary" : "bg-card hover:bg-muted/30"
                  }`}
                >
                  <Checkbox checked={isChecked} tabIndex={-1} className="pointer-events-none" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate font-medium">
                      <Activity className="h-3 w-3 shrink-0 text-muted-foreground" />
                      <span className="truncate">#{rec.id} {rec.originalFileName || rec.fileName || ""}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                      <span>{formatDate(rec.createdAt)}</span>
                      {rec.predictionLabel && (
                        <Badge
                          variant={rec.predictionLabel === "NORMAL" ? "outline" : "destructive"}
                          className="text-[9px] py-0 px-1 h-3.5"
                        >
                          {rec.predictionLabel}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      ) : (
        <div className="flex flex-wrap gap-2">
          {selectedRecordIds.length === 0 ? (
            <span className="text-xs text-slate-400 italic">{t("finalSummaryTab.records.noneReferenced")}</span>
          ) : (
            selectedRecordIds.map((recId) => (
              <Badge key={recId} variant="secondary" className="text-xs py-1 px-2 gap-1">
                <FileText className="w-3 h-3" />
                {t("finalSummaryTab.records.recordLabel", { id: recId })}
              </Badge>
            ))
          )}
        </div>
      )}
    </div>
  )
}

function FinalizedAddendaSection({
  summary,
  onOpenAddDialog,
}: {
  summary: ConsultationFinalSummaryResponse | null
  onOpenAddDialog: () => void
}) {
  const { t } = useTranslation("consultation")
  const addenda = summary?.addenda || []

  return (
    <div className="space-y-3 pt-3 border-t">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-warning-600" />
          {t("finalSummaryTab.addenda.title", { count: addenda.length })}
        </h4>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs gap-1 border-warning-300 hover:bg-warning-50 text-warning-900"
          onClick={onOpenAddDialog}
        >
          <PlusCircle className="w-3.5 h-3.5" />
          {t("finalSummaryTab.addenda.add")}
        </Button>
      </div>

      {addenda.length > 0 ? (
        <SummaryAddendaList
          addenda={addenda}
          formatReason={(reason) => t("finalSummaryTab.addenda.reason", { reason })}
        />
      ) : (
        <p className="text-xs text-muted-foreground italic">{t("finalSummaryTab.addenda.empty")}</p>
      )}
    </div>
  )
}

function DraftActionBar({
  isEditable,
  canFinalize,
  saving,
  finalizing,
  onSaveDraft,
  onRequestFinalize,
}: {
  isEditable: boolean
  canFinalize: boolean
  saving: boolean
  finalizing: boolean
  onSaveDraft: () => void
  onRequestFinalize: () => void
}) {
  const { t } = useTranslation("consultation")
  if (!isEditable && !canFinalize) return null

  return (
    <div className="flex items-center gap-3 pt-4 border-t">
      {isEditable && (
        <Button variant="outline" size="sm" onClick={onSaveDraft} disabled={saving || finalizing}>
          <Save className="mr-1.5 h-4 w-4" />
          {saving ? t("finalSummaryTab.actions.saving") : t("finalSummaryTab.actions.saveDraft")}
        </Button>
      )}
      {canFinalize && (
        <Button size="sm" onClick={onRequestFinalize} disabled={saving || finalizing}>
          <CheckCircle2 className="mr-1.5 h-4 w-4" />
          {t("finalSummaryTab.actions.finalize")}
        </Button>
      )}
    </div>
  )
}

function FinalSummaryDialogs({
  confirmFinalizeOpen,
  onConfirmFinalizeOpenChange,
  finalizing,
  onFinalize,
  addendumOpen,
  onAddendumOpenChange,
  addendumReason,
  onAddendumReasonChange,
  addendumContent,
  onAddendumContentChange,
  addingAddendum,
  onAddAddendum,
}: {
  confirmFinalizeOpen: boolean
  onConfirmFinalizeOpenChange: (open: boolean) => void
  finalizing: boolean
  onFinalize: () => void
  addendumOpen: boolean
  onAddendumOpenChange: (open: boolean) => void
  addendumReason: string
  onAddendumReasonChange: (v: string) => void
  addendumContent: string
  onAddendumContentChange: (v: string) => void
  addingAddendum: boolean
  onAddAddendum: () => void
}) {
  const { t } = useTranslation("consultation")

  return (
    <>
      <Dialog open={confirmFinalizeOpen} onOpenChange={onConfirmFinalizeOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("finalSummaryTab.confirmDialog.title")}</DialogTitle>
            <DialogDescription className="pt-2 text-slate-800 text-sm">
              {t("finalSummaryTab.confirmDialog.description")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => onConfirmFinalizeOpenChange(false)} disabled={finalizing}>
              {t("finalSummaryTab.actions.cancel")}
            </Button>
            <Button onClick={onFinalize} disabled={finalizing}>
              {finalizing ? t("finalSummaryTab.actions.processing") : t("finalSummaryTab.actions.confirmFinalize")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addendumOpen} onOpenChange={onAddendumOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <FileText className="w-4 h-4 text-warning-600" />
              {t("finalSummaryTab.addendumDialog.title")}
            </DialogTitle>
            <DialogDescription className="text-xs">{t("finalSummaryTab.addendumDialog.description")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <label htmlFor="addendum-reason" className="font-medium text-foreground">
                {t("finalSummaryTab.addendumDialog.reasonLabel")} <span className="text-danger-500">*</span>
              </label>
              <Input
                id="addendum-reason"
                placeholder={t("finalSummaryTab.addendumDialog.reasonPlaceholder")}
                value={addendumReason}
                onChange={(e) => onAddendumReasonChange(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="addendum-content" className="font-medium text-foreground">
                {t("finalSummaryTab.addendumDialog.contentLabel")} <span className="text-danger-500">*</span>
              </label>
              <Textarea
                id="addendum-content"
                placeholder={t("finalSummaryTab.addendumDialog.contentPlaceholder")}
                value={addendumContent}
                onChange={(e) => onAddendumContentChange(e.target.value)}
                className="min-h-[100px] text-xs"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" size="sm" onClick={() => onAddendumOpenChange(false)} disabled={addingAddendum}>
              {t("finalSummaryTab.actions.cancel")}
            </Button>
            <Button
              size="sm"
              onClick={onAddAddendum}
              disabled={addingAddendum || !addendumReason.trim() || !addendumContent.trim()}
            >
              {addingAddendum ? t("finalSummaryTab.actions.saving") : t("finalSummaryTab.actions.saveAddendum")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function useSummaryOverdueWatcher(
  summaryDueAt: string | null | undefined,
  summaryClosureStatus: FinalSummaryClosureStatus | null | undefined,
  finalizedAt: string | null | undefined,
  flowType: ConsultationFlowType | null | undefined,
  onFinalized?: () => void
) {
  const [currentTime, setCurrentTime] = useState<number>(() => Date.now())
  const [latestDispatchStatus, setLatestDispatchStatus] = useState<DoctorDispatchStatusResponse | null>(null)
  const onFinalizedRef = useRef(onFinalized)
  const hasTriggeredTimeoutRef = useRef(false)

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    onFinalizedRef.current = onFinalized
  }, [onFinalized])

  const summaryDueAtMs = summaryDueAt ? new Date(summaryDueAt).getTime() : 0
  const isSummaryOverdue =
    summaryClosureStatus === "SUMMARY_OVERDUE" || (summaryDueAtMs > 0 && currentTime >= summaryDueAtMs)

  useEffect(() => {
    if (!isSummaryOverdue || finalizedAt || hasTriggeredTimeoutRef.current) return
    hasTriggeredTimeoutRef.current = true
    void fetchLatestDispatchStatus(flowType).then((data) => {
      if (data) setLatestDispatchStatus(data)
    })
    onFinalizedRef.current?.()
  }, [isSummaryOverdue, finalizedAt, flowType])

  return {
    isSummaryOverdue,
    countdownMs: summaryDueAtMs - currentTime,
    latestDispatchStatus,
    setLatestDispatchStatus,
  }
}

function useSummaryAddendumActions(sessionId: string | number, onAdded: () => void) {
  const { toast } = useToast()
  const { t } = useTranslation("consultation")
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [content, setContent] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    if (!reason.trim() || !content.trim()) {
      toast({
        variant: "destructive",
        title: t("finalSummaryTab.toast.addendumMissingTitle"),
        description: t("finalSummaryTab.toast.addendumMissingDescription"),
      })
      return
    }
    setSubmitting(true)
    try {
      await consultationApi.addDoctorFinalSummaryAddendum(sessionId, {
        reason: reason.trim(),
        content: content.trim(),
      })
      toast({
        title: t("finalSummaryTab.toast.addendumAddedTitle"),
        description: t("finalSummaryTab.toast.addendumAddedDescription"),
      })
      setReason("")
      setContent("")
      setOpen(false)
      onAdded()
    } catch (error) {
      toast({
        variant: "destructive",
        title: t("finalSummaryTab.toast.addendumFailedTitle"),
        description: readError(error, t("finalSummaryTab.toast.addendumFailedDescription")),
      })
    } finally {
      setSubmitting(false)
    }
  }

  return { open, setOpen, reason, setReason, content, setContent, submitting, submit }
}

export function DoctorFinalSummaryTab({
  sessionId,
  sessionStatus,
  meaningfulCareOccurred,
  flowType,
  summaryDueAt,
  summaryClosureStatus,
  onFinalized,
}: DoctorFinalSummaryTabProps) {
  const [summary, setSummary] = useState<ConsultationFinalSummaryResponse | null>(null)
  const [scopedRecords, setScopedRecords] = useState<DoctorScopedHealthRecordResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [finalizing, setFinalizing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [draft, setDraft] = useState<SummaryDraftFields>(EMPTY_DRAFT)
  const [selectedRecordIds, setSelectedRecordIds] = useState<(string | number)[]>([])
  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false)

  const { toast } = useToast()
  const { t } = useTranslation("consultation")

  const fetchSummary = useCallback(() => {
    setLoading(true)
    setErrorMsg(null)
    void fetchSummaryAndScopedRecords(sessionId, t)
      .then((res) => {
        if (res.records) setScopedRecords(res.records)
        if (res.summary) {
          setSummary(res.summary)
          setDraft(toDraftFields(res.summary))
          if (Array.isArray(res.summary.referencedHealthRecordIds)) {
            setSelectedRecordIds(res.summary.referencedHealthRecordIds)
          }
        } else if (res.notFound) {
          setSummary(null)
          setDraft(EMPTY_DRAFT)
          setSelectedRecordIds([])
        } else if (res.error) {
          setErrorMsg(res.error)
        }
      })
      .finally(() => setLoading(false))
  }, [sessionId, t])

  useEffect(() => {
    fetchSummary()
  }, [fetchSummary])

  const overdue = useSummaryOverdueWatcher(summaryDueAt, summaryClosureStatus, summary?.finalizedAt, flowType, onFinalized)
  const addendum = useSummaryAddendumActions(sessionId, fetchSummary)

  const toggleRecordSelection = (recordId: string | number) => {
    setSelectedRecordIds((prev) =>
      prev.some((id) => String(id) === String(recordId))
        ? prev.filter((id) => String(id) !== String(recordId))
        : [...prev, recordId]
    )
  }

  const handleSaveError = (error: unknown, isFinalizeAction: boolean) => {
    if (isRecordUnavailableCode(error)) {
      setSelectedRecordIds([])
      toast({
        variant: "destructive",
        title: t("finalSummaryTab.toast.attachedUnavailableTitle"),
        description: t(
          isFinalizeAction
            ? "finalSummaryTab.toast.attachedUnavailableFinalize"
            : "finalSummaryTab.toast.attachedUnavailableDraft"
        ),
      })
      return
    }
    const fallbackKey = isFinalizeAction ? "finalSummaryTab.toast.finalizeFailed" : "finalSummaryTab.toast.saveDraftFailed"
    toast({ variant: "destructive", description: readError(error, t(fallbackKey)) })
  }

  const handleSaveDraft = async () => {
    if (!draft.summaryText.trim()) {
      toast({ variant: "destructive", description: t("finalSummaryTab.toast.summaryRequired") })
      return
    }
    setSaving(true)
    try {
      const payload = buildFinalSummaryPayload(draft, filterValidRecordIds(selectedRecordIds, scopedRecords))
      const res = await consultationApi.updateDoctorFinalSummary(sessionId, payload)
      setSummary(res.data)
      toast({ description: t("finalSummaryTab.toast.draftSaved") })
    } catch (error: unknown) {
      handleSaveError(error, false)
    } finally {
      setSaving(false)
    }
  }

  const handleFinalize = async () => {
    if (!draft.summaryText.trim() || !draft.observations.trim() || !draft.recommendations.trim()) {
      toast({
        variant: "destructive",
        title: t("finalSummaryTab.toast.missingRequiredTitle"),
        description: t("finalSummaryTab.toast.missingRequiredDescription"),
      })
      return
    }
    setFinalizing(true)
    try {
      const payload = buildFinalSummaryPayload(draft, filterValidRecordIds(selectedRecordIds, scopedRecords))
      await consultationApi.updateDoctorFinalSummary(sessionId, payload)
      const res = await consultationApi.finalizeDoctorFinalSummary(sessionId)
      setSummary(res.data)
      setConfirmFinalizeOpen(false)
      const dispatchData = await fetchLatestDispatchStatus(flowType)
      if (dispatchData) overdue.setLatestDispatchStatus(dispatchData)
      toast({ description: getFinalizeDispatchToast(dispatchData?.dispatchStatus, t) })
      onFinalized?.()
    } catch (error: unknown) {
      handleSaveError(error, true)
    } finally {
      setFinalizing(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 py-4">
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-10 w-32" />
      </div>
    )
  }

  if (errorMsg) {
    return (
      <div className="py-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-danger-500 mb-2" />
        <p className="text-danger-700 font-medium">{errorMsg}</p>
        <Button variant="outline" className="mt-4" onClick={fetchSummary}>
          {t("finalSummaryTab.retry")}
        </Button>
      </div>
    )
  }

  const isFinalized = summary?.status === "FINALIZED"
  const isEditable = !isFinalized && canEditFinalSummaryDraft({ status: sessionStatus, meaningfulCareOccurred })
  const canFinalize =
    !isFinalized && canFinalizeFinalSummary({ status: sessionStatus, meaningfulCareOccurred }) && Boolean(draft.summaryText.trim())

  return (
    <div className="py-4 space-y-6">
      <SummaryStatusBanners
        isFinalized={isFinalized}
        finalizedAt={summary?.finalizedAt}
        flowType={flowType}
        sessionStatus={sessionStatus}
        meaningfulCareOccurred={meaningfulCareOccurred}
        isSummaryOverdue={overdue.isSummaryOverdue}
        summaryDueAt={summaryDueAt}
        countdownMs={overdue.countdownMs}
        latestDispatchStatus={overdue.latestDispatchStatus}
      />

      <div className="space-y-4">
        <SummaryFormFields
          draft={draft}
          isEditable={isEditable}
          isFinalized={isFinalized}
          onUpdateField={(field, value) => setDraft((prev) => ({ ...prev, [field]: value }))}
        />

        <ReferencedRecordsSelector
          isEditable={isEditable}
          scopedRecords={scopedRecords}
          selectedRecordIds={selectedRecordIds}
          onToggleRecord={toggleRecordSelection}
        />

        {isFinalized && <FinalizedAddendaSection summary={summary} onOpenAddDialog={() => addendum.setOpen(true)} />}
      </div>

      {!isFinalized && (
        <DraftActionBar
          isEditable={isEditable}
          canFinalize={canFinalize}
          saving={saving}
          finalizing={finalizing}
          onSaveDraft={handleSaveDraft}
          onRequestFinalize={() => setConfirmFinalizeOpen(true)}
        />
      )}

      <FinalSummaryDialogs
        confirmFinalizeOpen={confirmFinalizeOpen}
        onConfirmFinalizeOpenChange={setConfirmFinalizeOpen}
        finalizing={finalizing}
        onFinalize={handleFinalize}
        addendumOpen={addendum.open}
        onAddendumOpenChange={addendum.setOpen}
        addendumReason={addendum.reason}
        onAddendumReasonChange={addendum.setReason}
        addendumContent={addendum.content}
        onAddendumContentChange={addendum.setContent}
        addingAddendum={addendum.submitting}
        onAddAddendum={addendum.submit}
      />
    </div>
  )
}
