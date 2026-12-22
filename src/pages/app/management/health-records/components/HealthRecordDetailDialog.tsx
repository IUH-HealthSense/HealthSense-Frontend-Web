import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { MeasurementVisuals } from "@/pages/app/general/afib-history/components/MeasurementVisuals"
import { XaiExplanationCard } from "@/pages/app/general/afib-history/components/XaiExplanationCard"
import { adminHealthRecordApi } from "@/services/health-record.service"
import type { HRVFeatures, HealthRecord } from "@/types/health-record"
import { formatRecordDate } from "@/lib/formatters"

interface HealthRecordDetailDialogProps {
  record: HealthRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
  showAdvancedMetrics?: boolean
}

export function HealthRecordDetailDialog({
  record,
  open,
  onOpenChange,
  showAdvancedMetrics = true,
}: HealthRecordDetailDialogProps) {
  const { t } = useTranslation("management")
  const [detailRecord, setDetailRecord] = useState<HealthRecord | null>(record)

  useEffect(() => {
    setDetailRecord(record)
    if (!open || !record?.id || record.status !== "COMPLETED") {
      return
    }
    const featuresObj = record.hrvFeatures as HRVFeatures | null | undefined
    if (Array.isArray(featuresObj?.chartData) && featuresObj.chartData.length > 0) {
      return
    }
    let cancelled = false
    adminHealthRecordApi
      .getHealthRecordById(String(record.id))
      .then((res) => {
        if (!cancelled && res?.data) {
          setDetailRecord(res.data)
        }
      })
      .catch(() => {
        // Fallback giữ record hiện có
      })
    return () => {
      cancelled = true
    }
  }, [open, record])

  const activeRecord = detailRecord || record
  if (!activeRecord) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-5xl flex-col overflow-hidden p-4 sm:p-6">
        <DialogHeader className="shrink-0 pr-8">
          <DialogTitle>{t("healthRecords.detail.title")}</DialogTitle>
          <DialogDescription>
            {t("healthRecords.detail.recordId", { id: activeRecord.id })}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 min-w-0 flex-auto overflow-y-auto overscroll-contain pr-2">
          <div className="grid grid-cols-2 gap-4 text-sm mb-6">
            <div>
              <span className="font-semibold text-slate-500">{t("healthRecords.detail.memberId")}</span>
              <p>{activeRecord.userId}</p>
            </div>
            <div>
              <span className="font-semibold text-slate-500">{t("healthRecords.detail.fileName")}</span>
              <p className="break-all">{activeRecord.fileName || '-'}</p>
            </div>
            <div>
              <span className="font-semibold text-slate-500">{t("healthRecords.detail.status")}</span>
              <p>
                <Badge variant="outline">{activeRecord.status}</Badge>
              </p>
            </div>
            <div>
              <span className="font-semibold text-slate-500">{t("healthRecords.detail.prediction")}</span>
              <p>
                {activeRecord.predictionLabel ? (
                  <Badge variant="outline">{activeRecord.predictionLabel}</Badge>
                ) : '-'}
              </p>
            </div>
            <div>
              <span className="font-semibold text-slate-500">{t("healthRecords.detail.confidence")}</span>
              <p>{activeRecord.confidence ? `${(activeRecord.confidence * 100).toFixed(2)}%` : '-'}</p>
            </div>
            <div>
              <span className="font-semibold text-slate-500">{t("healthRecords.detail.date")}</span>
              <p>{formatRecordDate(activeRecord.createdAt)}</p>
            </div>
          </div>

          {activeRecord.doctorVerifiedLabel && (
            <div className="mb-6 rounded-xl border border-primary-200 bg-primary-50/50 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-primary-900">Doctor Clinical Verification (HITL)</span>
                <Badge variant={activeRecord.aiAgreed ? "secondary" : "destructive"}>
                  {activeRecord.doctorVerifiedLabel}
                  {activeRecord.aiAgreed ? " · Agreed AI" : " · Corrected AI"}
                </Badge>
              </div>
              {activeRecord.doctorVerificationNote && (
                <p className="text-slate-700 italic">“{activeRecord.doctorVerificationNote}”</p>
              )}
              {activeRecord.doctorVerifiedAt && (
                <p className="text-[11px] text-slate-500">
                  Verified at: {formatRecordDate(activeRecord.doctorVerifiedAt)}
                </p>
              )}
            </div>
          )}

          {activeRecord.hrvFeatures && (
            <div className="mb-6 space-y-4">
              <MeasurementVisuals
                features={activeRecord.hrvFeatures as HRVFeatures}
                showAdvancedMetrics={showAdvancedMetrics}
              />
              {showAdvancedMetrics && <XaiExplanationCard features={activeRecord.hrvFeatures as HRVFeatures} />}
            </div>
          )}

          {showAdvancedMetrics && (
            <div>
              <h3 className="font-semibold mb-2">{t("healthRecords.detail.hrvFeatures")}</h3>
              {activeRecord.hrvFeatures && Object.keys(activeRecord.hrvFeatures).length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {Object.entries(activeRecord.hrvFeatures)
                    .filter(([, value]) =>
                      typeof value === "number" || typeof value === "string" || typeof value === "boolean"
                    )
                    .map(([key, value]) => (
                      <div key={key} className="bg-slate-50 p-2 rounded-md border text-xs">
                        <span className="font-medium block text-slate-500">{key}</span>
                        <span className="block truncate" title={String(value)}>{String(value)}</span>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic">{t("healthRecords.detail.noHrvFeatures")}</p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
