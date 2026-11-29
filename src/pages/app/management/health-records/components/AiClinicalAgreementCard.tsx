import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { CheckCircle2, Download, ShieldCheck, AlertTriangle, Eye, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { adminHealthRecordApi } from "@/services"
import type { AiClinicalAgreementResponse, AiModelAgreementRow, HealthRecord } from "@/types/health-record"
import { formatRecordDate } from "@/lib/formatters"

interface AiClinicalAgreementCardProps {
  onInspectRecord?: (record: HealthRecord) => void
}

function AgreementKpiGrid({ agreement, isVi }: { agreement: AiClinicalAgreementResponse; isVi: boolean }) {
  const rateText = agreement.agreementRate !== null ? `${agreement.agreementRate.toFixed(1)}%` : "--"
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {isVi ? "Tỷ lệ đồng thuận" : "Agreement rate"}
        </div>
        <div className="mt-1 text-2xl font-extrabold tabular-nums text-primary-700">{rateText}</div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          {isVi
            ? `${agreement.totalVerified}/${agreement.totalCompleted} ca đã kiểm định`
            : `${agreement.totalVerified}/${agreement.totalCompleted} verified`}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {isVi ? "Tổng ca đã kiểm định" : "Total verified"}
        </div>
        <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">{agreement.totalVerified}</div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          {isVi ? "Có nhãn chuẩn từ bác sĩ" : "Doctor ground-truth labels"}
        </div>
      </div>

      <div className="rounded-xl border border-success-200 bg-success-50/60 p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-success-700 flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" />
          {isVi ? "Khớp với AI" : "Agreed with AI"}
        </div>
        <div className="mt-1 text-2xl font-extrabold tabular-nums text-success-700">{agreement.agreedCount}</div>
        <div className="text-[11px] text-success-700/80 mt-0.5">
          {isVi ? "Bác sĩ đồng tình kết luận AI" : "AI verdict confirmed"}
        </div>
      </div>

      <div className="rounded-xl border border-warning-200 bg-warning-50/60 p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-warning-700 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" />
          {isVi ? "Bác sĩ hiệu chỉnh" : "Doctor corrected"}
        </div>
        <div className="mt-1 text-2xl font-extrabold tabular-nums text-warning-700">{agreement.disagreedCount}</div>
        <div className="text-[11px] text-warning-700/80 mt-0.5">
          {isVi ? "Ứng viên ưu tiên retrain" : "High-value retrain samples"}
        </div>
      </div>
    </div>
  )
}

function ModelAgreementGrid({ rows, isVi }: { rows: AiModelAgreementRow[]; isVi: boolean }) {
  if (rows.length === 0) return null
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-slate-700">
        {isVi ? "Độ đồng thuận theo phiên bản mô hình AI" : "Agreement by AI model version"}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {rows.map((row) => (
          <div
            key={row.modelVersion}
            className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-semibold text-slate-800">{row.modelVersion}</span>
              <span className="font-bold tabular-nums text-primary-700">
                {row.agreementRate !== null ? `${row.agreementRate.toFixed(1)}%` : "--"}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <div className="h-full rounded-full bg-primary-600" style={{ width: `${row.agreementRate ?? 0}%` }} />
            </div>
            <div className="text-[11px] text-slate-500">
              {isVi
                ? `${row.agreedCount} khớp · ${row.disagreedCount} lệch (${row.verifiedCount} ca)`
                : `${row.agreedCount} agreed · ${row.disagreedCount} corrected (${row.verifiedCount} total)`}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function DisagreementsTable({
  records,
  isVi,
  onInspectRecord,
}: {
  records: HealthRecord[]
  isVi: boolean
  onInspectRecord?: (record: HealthRecord) => void
}) {
  if (records.length === 0) return null
  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-slate-700">
        {isVi
          ? "Các ca gần đây bác sĩ hiệu chỉnh nhãn AI (Active Learning Queue)"
          : "Recent AI vs. Doctor label corrections (Active Learning Queue)"}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="text-left font-semibold px-3 py-2">ID</th>
              <th className="text-left font-semibold px-3 py-2">Model</th>
              <th className="text-left font-semibold px-3 py-2">{isVi ? "Nhãn AI" : "AI Label"}</th>
              <th className="text-left font-semibold px-3 py-2">{isVi ? "Bác sĩ chốt" : "Doctor Verdict"}</th>
              <th className="text-left font-semibold px-3 py-2">{isVi ? "Ghi chú" : "Note"}</th>
              <th className="text-left font-semibold px-3 py-2">{isVi ? "Thời điểm" : "Verified at"}</th>
              {onInspectRecord && <th className="px-3 py-2" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.map((rec) => (
              <tr key={rec.id} className="hover:bg-slate-50/80">
                <td className="px-3 py-2 font-mono text-slate-700">#{rec.id}</td>
                <td className="px-3 py-2 font-mono text-slate-500">{rec.modelVersion || "v6"}</td>
                <td className="px-3 py-2">
                  <Badge variant="outline">{rec.predictionLabel || "-"}</Badge>
                </td>
                <td className="px-3 py-2">
                  <Badge variant="secondary">{rec.doctorVerifiedLabel || "-"}</Badge>
                </td>
                <td className="px-3 py-2 text-slate-600 max-w-xs truncate" title={rec.doctorVerificationNote || ""}>
                  {rec.doctorVerificationNote || "-"}
                </td>
                <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                  {rec.doctorVerifiedAt ? formatRecordDate(rec.doctorVerifiedAt) : "-"}
                </td>
                {onInspectRecord && (
                  <td className="px-3 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={isVi ? "Xem chi tiết bản ghi" : "Inspect record"}
                      onClick={() => onInspectRecord(rec)}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function AiClinicalAgreementCard({ onInspectRecord }: AiClinicalAgreementCardProps) {
  const { i18n } = useTranslation("management")
  const { toast } = useToast()
  const isVi = i18n.language?.toLowerCase().startsWith("vi")
  const [agreement, setAgreement] = useState<AiClinicalAgreementResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  const loadAgreement = async () => {
    setLoading(true)
    try {
      const res = await adminHealthRecordApi.getAiClinicalAgreement()
      setAgreement(res.data)
    } catch {
      // Giữ UI gọn nếu chưa có dữ liệu đối soát
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAgreement()
  }, [])

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const blob = await adminHealthRecordApi.exportActiveLearningCsv()
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "healthsense-active-learning-dataset.csv"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast({
        description: isVi
          ? "Đã tải xuống tập dữ liệu Active Learning (CSV)."
          : "Downloaded Active Learning dataset (CSV).",
      })
    } catch {
      toast({
        variant: "destructive",
        description: isVi
          ? "Không thể xuất tập dữ liệu Active Learning."
          : "Failed to export Active Learning dataset.",
      })
    } finally {
      setExporting(false)
    }
  }

  if (loading && !agreement) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 animate-pulse space-y-3">
        <div className="h-4 w-56 rounded bg-slate-200" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="h-16 rounded-xl bg-slate-100" />
        </div>
      </div>
    )
  }

  if (!agreement) return null

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary-600" />
            <span>
              {isVi
                ? "Đối soát lâm sàng AI – Bác sĩ (Human-in-the-Loop & Active Learning)"
                : "AI – Doctor Clinical Agreement (Human-in-the-Loop & Active Learning)"}
            </span>
          </h3>
          <p className="text-xs text-slate-500">
            {isVi
              ? "Theo dõi độ khớp giữa nhãn dự đoán của AI và nhãn bác sĩ xác nhận; xuất dataset các ca đã kiểm định để huấn luyện lại model."
              : "Track agreement between AI predictions and doctor-verified clinical verdicts; export verified records for model retraining."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadAgreement()} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            {isVi ? "Làm mới" : "Refresh"}
          </Button>
          <Button size="sm" onClick={() => void handleExportCsv()} disabled={exporting || agreement.totalVerified === 0}>
            <Download className="w-3.5 h-3.5 mr-1.5" />
            {isVi ? "Xuất CSV Active Learning" : "Export Active Learning CSV"}
          </Button>
        </div>
      </div>

      <AgreementKpiGrid agreement={agreement} isVi={isVi} />
      <ModelAgreementGrid rows={agreement.byModelVersion} isVi={isVi} />
      <DisagreementsTable records={agreement.recentDisagreements} isVi={isVi} onInspectRecord={onInspectRecord} />

      {agreement.totalVerified === 0 && (
        <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl p-3">
          {isVi
            ? "Chưa có bản ghi nào được bác sĩ xác nhận lâm sàng. Khi bác sĩ xác nhận nhãn trên bản ghi AFib trong phiên tư vấn, tỷ lệ đồng thuận và tập dữ liệu Active Learning sẽ tự động cập nhật tại đây."
            : "No records have been clinically verified by a doctor yet. Once doctors verify AFib records inside consultation sessions, agreement metrics and Active Learning exports will appear here automatically."}
        </p>
      )}
    </div>
  )
}
