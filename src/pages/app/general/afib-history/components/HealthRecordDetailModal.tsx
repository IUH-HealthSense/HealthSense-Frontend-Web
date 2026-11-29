import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { useTranslation } from "react-i18next"
import {
  Clock,
  FileText,
  X,
  Download,
  Loader2,
  Printer,
  ShieldCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { 
  getPredictionMeta, 
  formatHrvNumber, 
  formatRecordDate 
} from "@/lib"
import { healthRecordApi } from "@/services"
import type { MemberHealthRecord } from "@/types/health-record"
import { MeasurementVisuals } from "./MeasurementVisuals"
import { XaiExplanationCard } from "./XaiExplanationCard"
import { printAfibReport } from "../utils/print-afib-report"

interface HealthRecordDetailModalProps {
  record: MemberHealthRecord | null
  isOpen: boolean
  onClose: () => void
}

export function HealthRecordDetailModal({ record, isOpen, onClose }: HealthRecordDetailModalProps) {
  const { t } = useTranslation("health")
  const { toast } = useToast()
  const [downloading, setDownloading] = useState(false)
  const [detailRecord, setDetailRecord] = useState<MemberHealthRecord | null>(record)

  useEffect(() => {
    setDetailRecord(record)
    if (!isOpen || !record?.id || record.status !== "COMPLETED") {
      return
    }
    const hasFullVisuals = Array.isArray(record.hrvFeatures?.chartData) && record.hrvFeatures.chartData.length > 0
    if (hasFullVisuals) {
      return
    }
    let cancelled = false
    healthRecordApi
      .getRecordById(record.id)
      .then((res) => {
        if (!cancelled && res?.data) {
          setDetailRecord(res.data)
        }
      })
      .catch(() => {
        // Fallback giữ nguyên record hiện có
      })
    return () => {
      cancelled = true
    }
  }, [isOpen, record])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown)
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen, onClose])

  const activeRecord = detailRecord || record
  if (!isOpen || !activeRecord) return null

  const meta = getPredictionMeta(activeRecord.predictionLabel, activeRecord.status)
  const features = activeRecord.hrvFeatures || {}
  const diagnosisCardTone =
    activeRecord.predictionLabel === "AFIB"
      ? "bg-danger-50/75 border-danger-200"
      : activeRecord.predictionLabel === "NORMAL"
        ? "bg-success-50/75 border-success-200"
        : activeRecord.predictionLabel === "UNCERTAIN"
          ? "bg-warning-50/75 border-warning-200"
          : "bg-slate-50 border-border"
  const confidenceTone =
    activeRecord.predictionLabel === "AFIB"
      ? "text-danger-700"
      : activeRecord.predictionLabel === "NORMAL"
        ? "text-success-700"
        : activeRecord.predictionLabel === "UNCERTAIN"
          ? "text-warning-700"
          : "text-foreground"

  return createPortal(
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b162c]/55 backdrop-blur-xs p-4 animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      <div 
        className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full shrink-0 bg-gradient-brand" aria-hidden="true" />
        <div className="p-6 flex flex-col gap-6 overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border pb-4">
          <div className="space-y-1">
            <h3 className="text-xl font-extrabold tracking-tight text-slate-900">
              {t("recordDetail.title")}
            </h3>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-primary-600" />
              <span>{t("recordDetail.measuredAt", { date: formatRecordDate(activeRecord.createdAt) })}</span>
              <span>•</span>
              <span>{t("recordDetail.file", { name: activeRecord.fileName })}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Diagnosis Assessment */}
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border shadow-2xs ${diagnosisCardTone}`}>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600 font-semibold">{t("recordDetail.aiConclusion")}</span>
              <span className={`inline-flex items-center justify-center min-w-32 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${meta.badgeClass}`}>
                {meta.label}
              </span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {meta.advice}
            </p>
          </div>

          {activeRecord.confidence !== undefined && activeRecord.confidence !== null && (
            <div className="shrink-0 sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/80">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">{t("recordDetail.afibProbability")}</span>
              <span className={`text-2xl font-extrabold tabular-nums ${confidenceTone}`}>{(activeRecord.confidence * 100).toFixed(1)}%</span>
            </div>
          )}
        </div>

        {/* Doctor Clinical Verification Banner (Human-in-the-Loop) */}
        {activeRecord.doctorVerifiedLabel && (
          <div className="rounded-2xl border border-primary-200 bg-primary-50/60 p-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-primary-900">
                <ShieldCheck className="w-4 h-4 text-primary-600" />
                <span>{t("recordDetail.doctorVerification.title")}</span>
              </div>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-white border border-primary-200 text-primary-700">
                {activeRecord.doctorVerifiedLabel}
              </span>
            </div>
            <p className="text-xs text-slate-700">
              {activeRecord.aiAgreed
                ? t("recordDetail.doctorVerification.agreed")
                : t("recordDetail.doctorVerification.corrected", {
                    label: activeRecord.doctorVerifiedLabel,
                  })}
            </p>
            {activeRecord.doctorVerificationNote && (
              <p className="text-xs text-slate-600 italic bg-white/80 rounded-lg px-3 py-1.5 border border-primary-100">
                “{activeRecord.doctorVerificationNote}”
              </p>
            )}
            {activeRecord.doctorVerifiedAt && (
              <p className="text-[11px] text-slate-500">
                {t("recordDetail.doctorVerification.verifiedAt", {
                  date: formatRecordDate(activeRecord.doctorVerifiedAt),
                })}
              </p>
            )}
          </div>
        )}

        {/* Waveform + Poincaré + SQI */}
        <MeasurementVisuals features={features} />

        {/* Kết quả theo cửa sổ 30 s và quy tắc cảnh báo theo thời gian (đồng bộ với Mobile) */}
        {features.windowAnalysis && Array.isArray(features.windowAnalysis.windows) && features.windowAnalysis.windows.length > 0 && (
          <div className="rounded-2xl bg-slate-50 border border-border p-4 space-y-2">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
              {t("recordDetail.temporal.title")}
            </h4>
            <p className={`text-xs font-semibold leading-5 ${features.windowAnalysis.alert ? "text-danger-600" : "text-foreground"}`}>
              {!features.windowAnalysis.temporalRuleAvailable
                ? t("recordDetail.temporal.unavailable")
                : features.windowAnalysis.alert && features.windowAnalysis.alertBranch === "two_window_high_confidence"
                  ? t("recordDetail.temporal.alertTwo", {
                      time: typeof features.windowAnalysis.alertTimeS === "number" ? Math.round(features.windowAnalysis.alertTimeS) : "--",
                    })
                  : features.windowAnalysis.alert
                    ? t("recordDetail.temporal.alertFive", {
                        time: typeof features.windowAnalysis.alertTimeS === "number" ? Math.round(features.windowAnalysis.alertTimeS) : "--",
                      })
                    : t("recordDetail.temporal.noAlert")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("recordDetail.temporal.accepted", {
                accepted: features.windowAnalysis.acceptedWindows,
                total: features.windowAnalysis.windows.length,
              })}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {features.windowAnalysis.windows.map((w) => {
                const style =
                  !w.accepted || typeof w.pMeta !== "number"
                    ? "bg-white border-border"
                    : w.pMeta >= 0.8
                      ? "bg-danger-50 border-danger-200"
                      : "bg-success-50 border-success-200"
                return (
                  <div key={w.index} className={`rounded-xl border px-2.5 py-1.5 text-xs ${style}`}>
                    <div className="text-[11px] text-muted-foreground">
                      {t("recordDetail.temporal.window", {
                        start: Math.round(w.startS),
                        end: Math.round(w.endS),
                      })}
                    </div>
                    <div className="font-semibold text-foreground mt-0.5">
                      {w.accepted && typeof w.pMeta === "number"
                        ? `${(w.pMeta * 100).toFixed(0)}%`
                        : t("recordDetail.temporal.rejected")}
                    </div>
                  </div>
                )
              })}
            </div>
            <p className="text-[11px] text-muted-foreground pt-1">{t("recordDetail.temporal.note")}</p>
          </div>
        )}

        {/* Giải thích quyết định AI (XAI: Đồng thuận 3 mô hình & đóng góp từng chỉ số HRV/PPG) */}
        <XaiExplanationCard features={features} />

        {/* 4 Core Physiological Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="relative overflow-hidden p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-danger-500 to-danger-400" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold block">{t("recordDetail.avgHeartRate")}</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {features.HR_mean ? formatHrvNumber(features.HR_mean, 0) : "--"}{" "}
              <span className="text-xs font-semibold text-danger-600">BPM</span>
            </div>
            <span className="text-[11px] text-muted-foreground block mt-0.5">60 - 100 BPM</span>
          </div>

          <div className="relative overflow-hidden p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-600 to-cyan-500" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold block">SDNN</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {features.SDNN ? formatHrvNumber(features.SDNN, 1) : "--"}{" "}
              <span className="text-xs font-semibold text-primary-600">ms</span>
            </div>
            <span className="text-[11px] text-muted-foreground block mt-0.5">30 - 100 ms</span>
          </div>

          <div className="relative overflow-hidden p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-600 to-cyan-400" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold block">RMSSD</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {features.RMSSD ? formatHrvNumber(features.RMSSD, 1) : "--"}{" "}
              <span className="text-xs font-semibold text-cyan-700">ms</span>
            </div>
            <span className="text-[11px] text-muted-foreground block mt-0.5">20 - 50 ms</span>
          </div>

          <div className="relative overflow-hidden p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-success-600 to-success-400" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold block">{t("recordDetail.lfHfRatio")}</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {features.LF_HF_Ratio ? formatHrvNumber(features.LF_HF_Ratio, 2) : "--"}
            </div>
            <span className="text-[11px] text-muted-foreground block mt-0.5">0.5 - 2.0</span>
          </div>
        </div>

        {/* Detailed HRV Features Table */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
            {t("recordDetail.hrvTitle")}
          </h4>

          <div className="rounded-2xl border border-border overflow-hidden text-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-border font-semibold text-muted-foreground">
                  <th className="py-2.5 px-4">{t("recordDetail.table.metric")}</th>
                  <th className="py-2.5 px-4 text-right sm:text-left">{t("recordDetail.table.value")}</th>
                  <th className="py-2.5 px-4 hidden md:table-cell">{t("recordDetail.table.referenceRange")}</th>
                  <th className="py-2.5 px-4 hidden sm:table-cell">{t("recordDetail.table.meaning")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal text-foreground">
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">Mean_NN</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.Mean_NN, 1)} ms
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">600 - 1200 ms</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.meanNn")}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">SDNN</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.SDNN, 1)} ms
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">30 - 100 ms</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.sdnn")}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">RMSSD</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.RMSSD, 1)} ms
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">20 - 50 ms</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.rmssd")}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">pNN50</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.pNN50, 1)}%
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">3% - 30%</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.pnn50")}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">CV</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.CV, 4)}
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">0.05 - 0.15</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.cv")}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">LF</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.LF, 3)}
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">0.04 - 0.15 Hz</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.lf")}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">HF</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.HF, 3)}
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">0.15 - 0.40 Hz</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.hf")}
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2 px-4 font-semibold">{t("recordDetail.lfHfRatio")}</td>
                  <td className="py-2 px-4 text-right sm:text-left font-medium">
                    {formatHrvNumber(features.LF_HF_Ratio, 2)}
                  </td>
                  <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">0.5 - 2.0</td>
                  <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">
                    {t("recordDetail.meaning.lfHf")}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-border text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>{t("recordDetail.fileSize", { size: formatHrvNumber(activeRecord.fileSize ? activeRecord.fileSize / 1024 : 0, 1) })}</span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const opened = printAfibReport(activeRecord, t)
                if (!opened) {
                  toast({
                    variant: "destructive",
                    title: t("common:toast.error"),
                    description: t("recordDetail.printReport.popupBlocked"),
                  })
                }
              }}
              className="h-9 px-3 rounded-xl border-primary-200 bg-primary-50/50 text-primary-700 hover:bg-primary-100/70 font-medium text-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 mr-1.5" /> {t("recordDetail.printReport.button")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={downloading}
              onClick={async () => {
                try {
                  setDownloading(true)
                  const res = await healthRecordApi.getDownloadUrl(activeRecord.id)
                  const downloadUrl = res.data?.downloadUrl || res.data?.uploadUrl
                  if (!downloadUrl) {
                    toast({ variant: "destructive", title: t("common:toast.error"), description: t("recordDetail.downloadUrlNotFound") })
                    return
                  }
                  const link = document.createElement("a")
                  link.href = downloadUrl
                  link.download = activeRecord.fileName || `health-record-${activeRecord.id}.csv`
                  link.target = "_blank"
                  link.rel = "noopener noreferrer"
                  document.body.appendChild(link)
                  link.click()
                  document.body.removeChild(link)
                } catch {
                  toast({ variant: "destructive", title: t("common:toast.error"), description: t("recordDetail.downloadUrlFailed") })
                } finally {
                  setDownloading(false)
                }
              }}
              className="h-9 px-3 rounded-xl border-border text-foreground font-medium text-xs cursor-pointer"
            >
              {downloading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> {t("recordDetail.downloading")}
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 mr-1.5" /> {t("recordDetail.downloadCsv")}
                </>
              )}
            </Button>
            <Button
              type="button"
              onClick={onClose}
              className="h-9 px-5 rounded-xl bg-gradient-brand hover:opacity-95 text-white font-semibold text-xs cursor-pointer shadow-sm shadow-primary-600/25"
            >
              {t("common:actions.close")}
            </Button>
          </div>
        </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
