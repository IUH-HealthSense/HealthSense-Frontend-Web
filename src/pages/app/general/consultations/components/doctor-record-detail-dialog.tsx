import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { AlertTriangle, CheckCircle2, FileText, Activity, Download, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { Skeleton } from "@/components/ui/skeleton"

import { MeasurementVisuals } from "@/pages/app/general/afib-history/components/MeasurementVisuals"
import { XaiExplanationCard } from "@/pages/app/general/afib-history/components/XaiExplanationCard"
import type { HRVFeatures, PredictionLabel } from "@/types/health-record"

import i18n from "@/lib/i18n"
import { consultationApi } from "@/services"
import type { DoctorScopedHealthRecordResponse } from "@/types/consultation"
import { formatDate, statusBadge } from "./shared"

const VERIFICATION_LABELS: PredictionLabel[] = ["NORMAL", "AFIB", "AFIB_SUSPECTED", "UNCERTAIN"]

interface DoctorRecordDetailDialogProps {
  sessionId: string | number
  recordId: string | number | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onReviewed?: (recordId: string | number) => void
}

function readError(error: unknown, fallback: string) {
  const err = error as { response?: { status?: number; data?: { message?: string } }; message?: string }
  if (err.response?.status === 403) return i18n.t("consultation:recordDetailDialog.errors.forbidden")
  if (err.response?.status === 404) return i18n.t("consultation:recordDetailDialog.errors.notFound")
  return err.response?.data?.message || err.message || fallback
}

export function DoctorRecordDetailDialog({
  sessionId,
  recordId,
  open,
  onOpenChange,
  onReviewed,
}: DoctorRecordDetailDialogProps) {
  const [detail, setDetail] = useState<DoctorScopedHealthRecordResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [selectedVerdict, setSelectedVerdict] = useState<PredictionLabel>("NORMAL")
  const [verdictNote, setVerdictNote] = useState("")
  const [verifying, setVerifying] = useState(false)
  const { toast } = useToast()
  const { t } = useTranslation("consultation")
  const isVi = i18n.language?.toLowerCase().startsWith("vi")

  useEffect(() => {
    if (!open || !recordId) {
      if (!open) {
        setDetail(null)
        setErrorMsg(null)
      }
      return
    }

    setLoading(true)
    setErrorMsg(null)
    consultationApi
      .getDoctorScopedRecordDetail(sessionId, recordId)
      .then((res) => {
        setDetail(res.data)
        const rec = res.data?.record
        const initial =
          (rec?.doctorVerifiedLabel as PredictionLabel | undefined) ||
          (rec?.predictionLabel as PredictionLabel | undefined) ||
          "NORMAL"
        setSelectedVerdict(VERIFICATION_LABELS.includes(initial) ? initial : "NORMAL")
        setVerdictNote(rec?.doctorVerificationNote ?? "")
      })
      .catch((error) => {
        setErrorMsg(readError(error, t("recordDetailDialog.errors.loadFailed")))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [sessionId, recordId, open, t])

  const handleClinicalVerify = async () => {
    if (!recordId) return
    setVerifying(true)
    try {
      const res = await consultationApi.verifyDoctorScopedRecordClinically(sessionId, recordId, {
        verifiedLabel: selectedVerdict,
        note: verdictNote.trim() || undefined,
      })
      setDetail(res.data)
      toast({
        description: isVi
          ? "Đã lưu xác nhận lâm sàng (Human-in-the-Loop)."
          : "Clinical verification saved (Human-in-the-Loop).",
      })
      onReviewed?.(recordId)
    } catch (error) {
      toast({
        variant: "destructive",
        description: readError(
          error,
          isVi ? "Không thể lưu xác nhận lâm sàng." : "Failed to save clinical verification."
        ),
      })
    } finally {
      setVerifying(false)
    }
  }

  const handleReview = async () => {
    if (!recordId) return
    setReviewing(true)
    try {
      await consultationApi.reviewDoctorScopedRecordAttention(sessionId, recordId)
      toast({ description: t("recordDetailDialog.toast.reviewed") })
      if (detail && detail.attention) {
        setDetail({
          ...detail,
          attention: { ...detail.attention, status: "REVIEWED" },
        })
      }
      onReviewed?.(recordId)
    } catch (error) {
      toast({ variant: "destructive", description: readError(error, t("recordDetailDialog.toast.reviewFailed")) })
    } finally {
      setReviewing(false)
    }
  }

  const handleDownloadRawArtifact = async () => {
    if (!recordId) return
    setDownloading(true)
    try {
      const res = await consultationApi.getDoctorScopedRawArtifact(sessionId, recordId)
      const downloadUrl = res.data.downloadUrl || res.data.uploadUrl
      if (downloadUrl) {
        const link = document.createElement("a")
        link.href = downloadUrl
        link.target = "_blank"
        link.rel = "noopener noreferrer"
        link.download = detail?.record?.originalFileName || detail?.record?.fileName || `health-record-${recordId}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        toast({ description: t("recordDetailDialog.toast.downloading") })
      } else {
        toast({
          variant: "destructive",
          title: t("recordDetailDialog.toast.downloadErrorTitle"),
          description: t("recordDetailDialog.toast.downloadLinkMissing"),
        })
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: t("recordDetailDialog.toast.downloadErrorTitle"),
        description: readError(error, t("recordDetailDialog.toast.downloadFailed")),
      })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-slate-500" />
            {t("recordDetailDialog.title")}
          </DialogTitle>
          <DialogDescription>{t("recordDetailDialog.recordId", { id: recordId })}</DialogDescription>
        </DialogHeader>

        <div className="py-2">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : errorMsg ? (
            <div className="rounded-md bg-danger-50 p-4 text-sm text-danger-700">{errorMsg}</div>
          ) : detail?.record ? (
            <div className="space-y-6">
              {detail.attention?.status === "REQUIRES_ATTENTION" && detail.attention?.reason === "AFIB" && (
                <div className="flex items-start gap-3 rounded-lg border border-warning-200 bg-warning-50 p-4">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning-500" />
                  <div>
                    <h4 className="font-medium text-warning-900">{t("recordDetailDialog.afibAlert.title")}</h4>
                    <p className="mt-1 text-sm text-warning-700">
                      {t("recordDetailDialog.afibAlert.description")}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 rounded-lg border p-4 text-sm">
                <div className="space-y-1">
                  <p className="text-muted-foreground">{t("recordDetailDialog.fields.fileName")}</p>
                  <p className="font-medium truncate" title={detail.record.fileName || detail.record.originalFileName}>
                    {detail.record.fileName || detail.record.originalFileName || "-"}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">{t("recordDetailDialog.fields.createdAt")}</p>
                  <p className="font-medium">{formatDate(detail.record.createdAt) || "-"}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">{t("recordDetailDialog.fields.processingStatus")}</p>
                  <div className="font-medium">
                    {statusBadge(detail.record.status || "-")}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-muted-foreground">{t("recordDetailDialog.fields.fileSize")}</p>
                  <p className="font-medium">
                    {detail.record.fileSize ? `${(detail.record.fileSize / 1024).toFixed(1)} KB` : "-"}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border bg-slate-50 p-4">
                <h4 className="mb-3 flex items-center gap-2 font-medium text-slate-700">
                  <Activity className="h-4 w-4" /> {t("recordDetailDialog.aiResult.title")}
                </h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="text-muted-foreground">{t("recordDetailDialog.aiResult.predictionLabel")}</p>
                    <div className="font-medium">
                      {detail.record.predictionLabel ? (
                        <Badge variant={detail.record.predictionLabel === "NORMAL" ? "secondary" : "destructive"}>
                          {detail.record.predictionLabel}
                        </Badge>
                      ) : (
                        "-"
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-muted-foreground">{t("recordDetailDialog.aiResult.confidence")}</p>
                    <p className="font-medium">
                      {detail.record.confidence ? `${(detail.record.confidence * 100).toFixed(1)}%` : "-"}
                    </p>
                  </div>
                </div>
              </div>

              {detail.record.hrvFeatures && (
                <>
                  <MeasurementVisuals features={detail.record.hrvFeatures as HRVFeatures} />
                  <XaiExplanationCard features={detail.record.hrvFeatures as HRVFeatures} />
                </>
              )}

              {/* Human-in-the-Loop Clinical Verification */}
              {detail.record.status === "COMPLETED" && (
                <div className="rounded-xl border border-primary-200 bg-primary-50/40 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-primary-600" />
                      <span>
                        {isVi
                          ? "Xác nhận lâm sàng của Bác sĩ (Human-in-the-Loop)"
                          : "Doctor Clinical Verification (Human-in-the-Loop)"}
                      </span>
                    </h4>
                    {detail.record.doctorVerifiedLabel && (
                      <Badge variant={detail.record.aiAgreed ? "secondary" : "destructive"}>
                        {detail.record.aiAgreed
                          ? isVi
                            ? `Đã xác nhận · Đồng ý AI (${detail.record.doctorVerifiedLabel})`
                            : `Verified · Agreed with AI (${detail.record.doctorVerifiedLabel})`
                          : isVi
                            ? `Đã hiệu chỉnh → ${detail.record.doctorVerifiedLabel}`
                            : `Corrected → ${detail.record.doctorVerifiedLabel}`}
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-slate-600">
                    {isVi
                      ? "Chọn kết luận lâm sàng cuối cùng để phản hồi chất lượng AI và đóng góp dữ liệu huấn luyện lại."
                      : "Select the final clinical verdict to monitor AI accuracy and feed the Active Learning pipeline."}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {VERIFICATION_LABELS.map((label) => {
                      const active = selectedVerdict === label
                      const isAiChoice = detail.record.predictionLabel === label
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setSelectedVerdict(label)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? "bg-primary-600 text-white border-primary-600"
                              : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {label}
                          {isAiChoice ? " (AI)" : ""}
                        </button>
                      )
                    })}
                  </div>

                  <textarea
                    value={verdictNote}
                    onChange={(e) => setVerdictNote(e.target.value)}
                    rows={2}
                    maxLength={1000}
                    placeholder={
                      isVi
                        ? "Ghi chú lâm sàng tùy chọn (vd: xác nhận trên ECG 12 chuyển đạo, ngoại tâm thu lành tính...)"
                        : "Optional clinical note (e.g., confirmed on 12-lead ECG, benign PAC artifact...)"
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {detail.record.doctorVerifiedAt
                        ? isVi
                          ? `Cập nhật gần nhất: ${formatDate(detail.record.doctorVerifiedAt)}`
                          : `Last verified: ${formatDate(detail.record.doctorVerifiedAt)}`
                        : isVi
                          ? "Chưa có xác nhận lâm sàng"
                          : "Not yet clinically verified"}
                    </span>
                    <Button
                      size="sm"
                      onClick={() => void handleClinicalVerify()}
                      disabled={verifying}
                    >
                      <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                      {verifying
                        ? isVi
                          ? "Đang lưu..."
                          : "Saving..."
                        : isVi
                          ? "Lưu xác nhận lâm sàng"
                          : "Save clinical verdict"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <DialogFooter className="gap-2 sm:justify-between flex-wrap">
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t("recordDetailDialog.actions.close")}
            </Button>
            {detail?.record && (
              <Button
                variant="outline"
                onClick={handleDownloadRawArtifact}
                disabled={downloading}
                className="gap-1.5"
              >
                <Download className="h-4 w-4" />
                {downloading ? t("recordDetailDialog.actions.downloading") : t("recordDetailDialog.actions.downloadCsv")}
              </Button>
            )}
          </div>
          {detail?.attention?.status === "REQUIRES_ATTENTION" && (
            <Button onClick={() => void handleReview()} disabled={reviewing}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              {t("recordDetailDialog.actions.markReviewed")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
