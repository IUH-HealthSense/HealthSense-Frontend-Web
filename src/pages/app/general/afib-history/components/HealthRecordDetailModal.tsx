import { useEffect, useEffectEvent, useState } from "react"
import { createPortal } from "react-dom"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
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
  formatRecordDate,
} from "@/lib"
import { healthRecordApi } from "@/services"
import type { HRVFeatures, MemberHealthRecord, WindowAnalysis } from "@/types/health-record"
import { MeasurementVisuals } from "./MeasurementVisuals"
import { XaiExplanationCard } from "./XaiExplanationCard"
import { printAfibReport } from "../utils/print-afib-report"

interface HealthRecordDetailModalProps {
  record: MemberHealthRecord | null
  isOpen: boolean
  onClose: () => void
}

type WindowItem = WindowAnalysis["windows"][number]

interface DiagnosisTone {
  cardTone: string
  confidenceTone: string
}

const DIAGNOSIS_TONES: Record<string, DiagnosisTone> = {
  AFIB: {
    cardTone: "bg-danger-50/75 border-danger-200",
    confidenceTone: "text-danger-700",
  },
  NORMAL: {
    cardTone: "bg-success-50/75 border-success-200",
    confidenceTone: "text-success-700",
  },
  UNCERTAIN: {
    cardTone: "bg-warning-50/75 border-warning-200",
    confidenceTone: "text-warning-700",
  },
}

const DEFAULT_DIAGNOSIS_TONE: DiagnosisTone = {
  cardTone: "bg-slate-50 border-border",
  confidenceTone: "text-foreground",
}

function getDiagnosisTone(label?: string | null): DiagnosisTone {
  if (!label) return DEFAULT_DIAGNOSIS_TONE
  return DIAGNOSIS_TONES[label] ?? DEFAULT_DIAGNOSIS_TONE
}

function getTemporalStatusText(windowAnalysis: WindowAnalysis, t: TFunction<"health">): string {
  if (!windowAnalysis.temporalRuleAvailable) {
    return t("recordDetail.temporal.unavailable")
  }
  if (!windowAnalysis.alert) {
    return t("recordDetail.temporal.noAlert")
  }
  const time = typeof windowAnalysis.alertTimeS === "number" ? Math.round(windowAnalysis.alertTimeS) : "--"
  const key =
    windowAnalysis.alertBranch === "two_window_high_confidence"
      ? "recordDetail.temporal.alertTwo"
      : "recordDetail.temporal.alertFive"
  return t(key, { time })
}

function getWindowTileStyle(win: WindowItem): string {
  if (!win.accepted || typeof win.pMeta !== "number") {
    return "bg-white border-border"
  }
  return win.pMeta >= 0.8
    ? "bg-danger-50 border-danger-200"
    : "bg-success-50 border-success-200"
}

function triggerFileDownload(url: string, fileName: string): void {
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.target = "_blank"
  link.rel = "noopener noreferrer"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function RecordDetailHeader({
  record,
  onClose,
}: {
  record: MemberHealthRecord
  onClose: () => void
}) {
  const { t } = useTranslation("health")
  return (
    <div className="flex items-start justify-between border-b border-border pb-4">
      <div className="space-y-1">
        <h3 id="health-record-detail-title" className="text-xl font-extrabold tracking-tight text-slate-900">
          {t("recordDetail.title")}
        </h3>
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-primary-600" />
          <span>{t("recordDetail.measuredAt", { date: formatRecordDate(record.createdAt) })}</span>
          <span>•</span>
          <span>{t("recordDetail.file", { name: record.fileName })}</span>
        </p>
      </div>

      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="p-1.5 rounded-xl hover:bg-slate-100 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  )
}

function DiagnosisAssessmentBanner({ record }: { record: MemberHealthRecord }) {
  const { t } = useTranslation("health")
  const meta = getPredictionMeta(record.predictionLabel, record.status)
  const { cardTone, confidenceTone } = getDiagnosisTone(record.predictionLabel)
  const hasConfidence = record.confidence !== undefined && record.confidence !== null

  return (
    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border shadow-2xs ${cardTone}`}>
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

      {hasConfidence && (
        <div className="shrink-0 sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/80">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 block">
            {t("recordDetail.afibProbability")}
          </span>
          <span className={`text-2xl font-extrabold tabular-nums ${confidenceTone}`}>
            {(record.confidence! * 100).toFixed(1)}%
          </span>
        </div>
      )}
    </div>
  )
}

function DoctorVerificationBanner({ record }: { record: MemberHealthRecord }) {
  const { t } = useTranslation("health")
  if (!record.doctorVerifiedLabel) return null

  return (
    <div className="rounded-2xl border border-primary-200 bg-primary-50/60 p-4 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-primary-900">
          <ShieldCheck className="w-4 h-4 text-primary-600" />
          <span>{t("recordDetail.doctorVerification.title")}</span>
        </div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-white border border-primary-200 text-primary-700">
          {record.doctorVerifiedLabel}
        </span>
      </div>
      <p className="text-xs text-slate-700">
        {record.aiAgreed
          ? t("recordDetail.doctorVerification.agreed")
          : t("recordDetail.doctorVerification.corrected", {
              label: record.doctorVerifiedLabel,
            })}
      </p>
      {record.doctorVerificationNote && (
        <p className="text-xs text-slate-600 italic bg-white/80 rounded-lg px-3 py-1.5 border border-primary-100">
          “{record.doctorVerificationNote}”
        </p>
      )}
      {record.doctorVerifiedAt && (
        <p className="text-[11px] text-slate-500">
          {t("recordDetail.doctorVerification.verifiedAt", {
            date: formatRecordDate(record.doctorVerifiedAt),
          })}
        </p>
      )}
    </div>
  )
}

function TemporalWindowAnalysisCard({ windowAnalysis }: { windowAnalysis?: WindowAnalysis }) {
  const { t } = useTranslation("health")
  if (!windowAnalysis || !Array.isArray(windowAnalysis.windows) || windowAnalysis.windows.length === 0) {
    return null
  }

  return (
    <div className="rounded-2xl bg-slate-50 border border-border p-4 space-y-2">
      <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
        {t("recordDetail.temporal.title")}
      </h4>
      <p className={`text-xs font-semibold leading-5 ${windowAnalysis.alert ? "text-danger-600" : "text-foreground"}`}>
        {getTemporalStatusText(windowAnalysis, t)}
      </p>
      <p className="text-xs text-muted-foreground">
        {t("recordDetail.temporal.accepted", {
          accepted: windowAnalysis.acceptedWindows,
          total: windowAnalysis.windows.length,
        })}
      </p>
      <div className="flex flex-wrap gap-1.5 pt-1">
        {windowAnalysis.windows.map((w) => (
          <div key={w.index} className={`rounded-xl border px-2.5 py-1.5 text-xs ${getWindowTileStyle(w)}`}>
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
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground pt-1">{t("recordDetail.temporal.note")}</p>
    </div>
  )
}

function CorePhysiologicalMetricsGrid({ features }: { features: HRVFeatures }) {
  const { t } = useTranslation("health")
  const items = [
    {
      id: "hr",
      barClass: "from-danger-500 to-danger-400",
      label: t("recordDetail.avgHeartRate"),
      value: features.HR_mean ? formatHrvNumber(features.HR_mean, 0) : "--",
      unit: "BPM",
      unitClass: "text-danger-600",
      range: "60 - 100 BPM",
    },
    {
      id: "sdnn",
      barClass: "from-primary-600 to-cyan-500",
      label: "SDNN",
      value: features.SDNN ? formatHrvNumber(features.SDNN, 1) : "--",
      unit: "ms",
      unitClass: "text-primary-600",
      range: "30 - 100 ms",
    },
    {
      id: "rmssd",
      barClass: "from-cyan-600 to-cyan-400",
      label: "RMSSD",
      value: features.RMSSD ? formatHrvNumber(features.RMSSD, 1) : "--",
      unit: "ms",
      unitClass: "text-cyan-700",
      range: "20 - 50 ms",
    },
    {
      id: "lfhf",
      barClass: "from-success-600 to-success-400",
      label: t("recordDetail.lfHfRatio"),
      value: features.LF_HF_Ratio ? formatHrvNumber(features.LF_HF_Ratio, 2) : "--",
      unit: "",
      unitClass: "",
      range: "0.5 - 2.0",
    },
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item) => (
        <div key={item.id} className="relative overflow-hidden p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.barClass}`} aria-hidden="true" />
          <span className="text-[11px] uppercase tracking-wide text-slate-500 font-bold block">{item.label}</span>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {item.value}
            {item.unit ? (
              <>
                {" "}
                <span className={`text-xs font-semibold ${item.unitClass}`}>{item.unit}</span>
              </>
            ) : null}
          </div>
          <span className="text-[11px] text-muted-foreground block mt-0.5">{item.range}</span>
        </div>
      ))}
    </div>
  )
}

function DetailedHrvTable({ features }: { features: HRVFeatures }) {
  const { t } = useTranslation("health")
  const rows = [
    { id: "meanNn", name: "Mean_NN", value: `${formatHrvNumber(features.Mean_NN, 1)} ms`, range: "600 - 1200 ms", meaning: t("recordDetail.meaning.meanNn") },
    { id: "sdnn", name: "SDNN", value: `${formatHrvNumber(features.SDNN, 1)} ms`, range: "30 - 100 ms", meaning: t("recordDetail.meaning.sdnn") },
    { id: "rmssd", name: "RMSSD", value: `${formatHrvNumber(features.RMSSD, 1)} ms`, range: "20 - 50 ms", meaning: t("recordDetail.meaning.rmssd") },
    { id: "pnn50", name: "pNN50", value: `${formatHrvNumber(features.pNN50, 1)}%`, range: "3% - 30%", meaning: t("recordDetail.meaning.pnn50") },
    { id: "cv", name: "CV", value: formatHrvNumber(features.CV, 4), range: "0.05 - 0.15", meaning: t("recordDetail.meaning.cv") },
    { id: "lf", name: "LF", value: formatHrvNumber(features.LF, 3), range: "0.04 - 0.15 Hz", meaning: t("recordDetail.meaning.lf") },
    { id: "hf", name: "HF", value: formatHrvNumber(features.HF, 3), range: "0.15 - 0.40 Hz", meaning: t("recordDetail.meaning.hf") },
    { id: "lfHf", name: t("recordDetail.lfHfRatio"), value: formatHrvNumber(features.LF_HF_Ratio, 2), range: "0.5 - 2.0", meaning: t("recordDetail.meaning.lfHf") },
  ]

  return (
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
            {rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="py-2 px-4 font-semibold">{row.name}</td>
                <td className="py-2 px-4 text-right sm:text-left font-medium">{row.value}</td>
                <td className="py-2 px-4 text-muted-foreground hidden md:table-cell">{row.range}</td>
                <td className="py-2 px-4 text-muted-foreground hidden sm:table-cell">{row.meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function RecordDetailFooter({
  record,
  onClose,
}: {
  record: MemberHealthRecord
  onClose: () => void
}) {
  const { t } = useTranslation("health")
  const { toast } = useToast()
  const [downloading, setDownloading] = useState(false)

  const handlePrint = () => {
    const opened = printAfibReport(record, t)
    if (!opened) {
      toast({
        variant: "destructive",
        title: t("common:toast.error"),
        description: t("recordDetail.printReport.popupBlocked"),
      })
    }
  }

  const handleDownload = async () => {
    try {
      setDownloading(true)
      const res = await healthRecordApi.getDownloadUrl(record.id)
      const downloadUrl = res.data?.downloadUrl || res.data?.uploadUrl
      if (!downloadUrl) {
        toast({
          variant: "destructive",
          title: t("common:toast.error"),
          description: t("recordDetail.downloadUrlNotFound"),
        })
        return
      }
      triggerFileDownload(downloadUrl, record.fileName || `health-record-${record.id}.csv`)
    } catch {
      toast({
        variant: "destructive",
        title: t("common:toast.error"),
        description: t("recordDetail.downloadUrlFailed"),
      })
    } finally {
      setDownloading(false)
    }
  }

  const fileSizeKb = record.fileSize ? record.fileSize / 1024 : 0

  return (
    <div className="flex items-center justify-between pt-3 border-t border-border text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <FileText className="w-3.5 h-3.5" />
        <span>{t("recordDetail.fileSize", { size: formatHrvNumber(fileSizeKb, 1) })}</span>
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrint}
          className="h-9 px-3 rounded-xl border-primary-200 bg-primary-50/50 text-primary-700 hover:bg-primary-100/70 font-medium text-xs cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5 mr-1.5" /> {t("recordDetail.printReport.button")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={downloading}
          onClick={handleDownload}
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
  )
}

export function HealthRecordDetailModal({ record, isOpen, onClose }: HealthRecordDetailModalProps) {
  const [detailRecord, setDetailRecord] = useState<MemberHealthRecord | null>(record)

  useEffect(() => {
    setDetailRecord(record)
    const hasFullVisuals =
      Array.isArray(record?.hrvFeatures?.chartData) && record.hrvFeatures.chartData.length > 0
    if (!isOpen || !record?.id || record.status !== "COMPLETED" || hasFullVisuals) {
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

  const onEscapeClose = useEffectEvent(() => {
    onClose()
  })

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onEscapeClose()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen])

  const activeRecord = detailRecord || record
  if (!isOpen || !activeRecord) return null

  const features = activeRecord.hrvFeatures || {}

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="fixed inset-0 bg-[#0b162c]/55 backdrop-blur-xs cursor-pointer border-0 p-0"
      />
      <dialog
        open
        aria-modal="true"
        aria-labelledby="health-record-detail-title"
        className="relative z-10 m-0 p-0 max-w-4xl w-full bg-white text-inherit rounded-2xl overflow-hidden shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col cursor-default"
      >
        <div className="h-1.5 w-full shrink-0 bg-gradient-brand" aria-hidden="true" />
        <div className="p-6 flex flex-col gap-6 overflow-y-auto">
          <RecordDetailHeader record={activeRecord} onClose={onClose} />
          <DiagnosisAssessmentBanner record={activeRecord} />
          <DoctorVerificationBanner record={activeRecord} />
          <MeasurementVisuals features={features} />
          <TemporalWindowAnalysisCard windowAnalysis={features.windowAnalysis} />
          <XaiExplanationCard features={features} />
          <CorePhysiologicalMetricsGrid features={features} />
          <DetailedHrvTable features={features} />
          <RecordDetailFooter record={activeRecord} onClose={onClose} />
        </div>
      </dialog>
    </div>,
    document.body
  )
}
