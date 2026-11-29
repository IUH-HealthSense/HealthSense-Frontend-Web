import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Calendar, RotateCw, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  type StatisticsPreset,
  getPresetDateRange,
  getDaysDifference,
} from "@/pages/app/general/statistics/utils/date-range"

interface DoctorStatisticsFilterBarProps {
  preset: StatisticsPreset
  startDateStr: string
  endDateStr: string
  isFetching: boolean
  onPresetChange: (preset: StatisticsPreset) => void
  onCustomRangeChange: (start: string, end: string) => void
  onRefresh: () => void
}

const PRESET_OPTIONS: { id: StatisticsPreset; labelKey: string }[] = [
  { id: "7d", labelKey: "doctorStatistics.filter.presets.7d" },
  { id: "30d", labelKey: "doctorStatistics.filter.presets.30d" },
  { id: "90d", labelKey: "doctorStatistics.filter.presets.90d" },
  { id: "custom", labelKey: "doctorStatistics.filter.presets.custom" },
]

function validateDateRange(newStart: string, newEnd: string): string | null {
  if (!newStart || !newEnd) return null
  if (newStart > newEnd) return "doctorStatistics.filter.rangeInvalid"
  if (getDaysDifference(newStart, newEnd) > 366) return "doctorStatistics.filter.rangeExceeded"
  return null
}

function PresetButtonGroup({
  activePreset,
  onSelect,
}: {
  activePreset: StatisticsPreset
  onSelect: (preset: StatisticsPreset) => void
}) {
  const { t } = useTranslation("health")
  return (
    <div className="flex items-center rounded-xl bg-slate-100 p-1">
      {PRESET_OPTIONS.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelect(item.id)}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            activePreset === item.id
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {t(item.labelKey)}
        </button>
      ))}
    </div>
  )
}

function CustomDateInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5">
      <Calendar className="w-3.5 h-3.5 text-slate-400" />
      <span className="text-slate-400 text-[11px]">{label}:</span>
      <input
        type="date"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent text-xs font-medium text-slate-800 outline-none"
      />
    </div>
  )
}

export function DoctorStatisticsFilterBar({
  preset,
  startDateStr,
  endDateStr,
  isFetching,
  onPresetChange,
  onCustomRangeChange,
  onRefresh,
}: DoctorStatisticsFilterBarProps) {
  const { t } = useTranslation("health")

  const [tempStart, setTempStart] = useState(startDateStr)
  const [tempEnd, setTempEnd] = useState(endDateStr)
  const [validationError, setValidationError] = useState<string | null>(null)

  const handleSelectPreset = (p: StatisticsPreset) => {
    setValidationError(null)
    onPresetChange(p)
    if (p !== "custom") {
      const range = getPresetDateRange(p)
      setTempStart(range.startDateStr)
      setTempEnd(range.endDateStr)
    }
  }

  const handleApplyCustomDates = (newStart: string, newEnd: string) => {
    if (!newStart || !newEnd) return

    const errorKey = validateDateRange(newStart, newEnd)
    if (errorKey) {
      setValidationError(t(errorKey))
      return
    }

    setValidationError(null)
    onCustomRangeChange(newStart, newEnd)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        {/* Left: Presets & Custom Date Pickers */}
        <div className="flex flex-wrap items-center gap-3">
          <PresetButtonGroup activePreset={preset} onSelect={handleSelectPreset} />

          {preset === "custom" && (
            <div className="flex items-center gap-2 text-xs">
              <CustomDateInput
                label={t("doctorStatistics.filter.from")}
                value={tempStart}
                onChange={(val) => {
                  setTempStart(val)
                  handleApplyCustomDates(val, tempEnd)
                }}
              />
              <span className="text-slate-300">-</span>
              <CustomDateInput
                label={t("doctorStatistics.filter.to")}
                value={tempEnd}
                onChange={(val) => {
                  setTempEnd(val)
                  handleApplyCustomDates(tempStart, val)
                }}
              />
            </div>
          )}
        </div>

        {/* Right: Refresh Button */}
        <div className="flex items-center gap-3 self-end sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isFetching}
            className="rounded-xl border-slate-200 h-8 px-2.5 text-xs text-slate-700 hover:bg-slate-50"
            title={t("doctorStatistics.filter.refresh")}
          >
            <RotateCw
              className={`w-3.5 h-3.5 ${isFetching ? "animate-spin text-primary-600" : "text-slate-600"}`}
            />
          </Button>
        </div>
      </div>

      {/* Inline Validation Error */}
      {validationError && (
        <div className="flex items-center gap-2 rounded-xl bg-warning-50 border border-warning-200 px-3 py-2 text-xs text-warning-800">
          <AlertCircle className="w-4 h-4 text-warning-600 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  )
}
