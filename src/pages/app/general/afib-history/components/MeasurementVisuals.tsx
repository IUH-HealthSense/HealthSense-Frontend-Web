import type { TFunction } from "i18next"
import { Trans, useTranslation } from "react-i18next"
import { Activity, Droplets, Gauge, HeartPulse, ShieldAlert, ShieldCheck, Wind } from "lucide-react"

import { useRecharts } from "@/hooks/use-recharts"
import type { HRVFeatures } from "@/types/health-record"

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is number => typeof v === "number" && Number.isFinite(v))
}

function SqiBadge({ features }: { features: HRVFeatures }) {
  const { t } = useTranslation("health")
  if (typeof features.sqi_ok !== "boolean") return null

  const ok = features.sqi_ok
  const ratio =
    typeof features.sqi_valid_ratio === "number"
      ? t("measurementVisuals.sqi.validRatio", { value: (features.sqi_valid_ratio * 100).toFixed(0) })
      : ""

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border shadow-xs ${
        ok
          ? "bg-success-50 text-success-700 border-success-200"
          : "bg-danger-50 text-danger-700 border-danger-200"
      }`}
    >
      {ok ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
      {ok ? t("measurementVisuals.sqi.good", { ratio }) : t("measurementVisuals.sqi.poor")}
    </span>
  )
}

interface MetricTile {
  key: string
  icon: typeof Activity
  label: string
  value: string
  unit?: string
  note?: string
}

function buildExtraTiles(features: HRVFeatures, t: TFunction, showAdvancedMetrics: boolean): MetricTile[] {
  const tiles: MetricTile[] = []

  if (typeof features.deviceSpO2 === "number") {
    tiles.push({
      key: "spo2",
      icon: Droplets,
      label: "SpO2",
      value: features.deviceSpO2.toFixed(0),
      unit: "%",
      note: t("measurementVisuals.tiles.spo2Note"),
    })
  }
  if (showAdvancedMetrics && typeof features.respiratoryRate === "number") {
    tiles.push({
      key: "resp",
      icon: Wind,
      label: t("measurementVisuals.tiles.respiratoryRate"),
      value: features.respiratoryRate.toFixed(1),
      unit: t("measurementVisuals.tiles.breathsPerMin"),
      note: t("measurementVisuals.tiles.respiratoryRateNote"),
    })
  }
  if (typeof features.hrMin === "number" && typeof features.hrMax === "number") {
    tiles.push({
      key: "hrrange",
      icon: HeartPulse,
      label: t("measurementVisuals.tiles.hrRange"),
      value: `${features.hrMin.toFixed(0)} - ${features.hrMax.toFixed(0)}`,
      unit: "BPM",
      note: t("measurementVisuals.tiles.hrRangeNote"),
    })
  }
  if (showAdvancedMetrics && typeof features.perfusionIndex === "number") {
    tiles.push({
      key: "pi",
      icon: Activity,
      label: t("measurementVisuals.tiles.perfusionIndex"),
      value: features.perfusionIndex.toFixed(2),
      unit: "%",
      note: t("measurementVisuals.tiles.perfusionNote"),
    })
  }
  // Stress score chỉ hiển thị khi nhịp không quá bất thường —
  // với nhịp AFib, chỉ số này mất ý nghĩa và dễ gây hiểu lầm
  const irregular = typeof features.pNN50 === "number" && features.pNN50 > 40
  if (showAdvancedMetrics && typeof features.stressScore === "number" && !irregular) {
    tiles.push({
      key: "stress",
      icon: Gauge,
      label: t("measurementVisuals.tiles.stressScore"),
      value: String(features.stressScore),
      unit: "/100",
      note: t("measurementVisuals.tiles.stressNote"),
    })
  }
  return tiles
}

/**
 * Khối trực quan của một phép đo: sóng mạch PPG + đồ thị Poincaré + badge SQI.
 * Toàn bộ dữ liệu lấy từ hrvFeatures đã lưu sẵn trong record (AI Service sinh):
 * - chartData: 300 điểm sóng mạch (mọi record từ trước đến nay đều có)
 * - nnIntervals + sqi_*: chỉ có ở các phép đo mới — tự ẩn nếu thiếu
 */
export function MeasurementVisuals({
  features,
  showAdvancedMetrics = true,
}: {
  features: HRVFeatures
  showAdvancedMetrics?: boolean
}) {
  const { t } = useTranslation("health")
  const recharts = useRecharts()
  const wave = asNumberArray(features.chartData)
  const nn = asNumberArray(features.nnIntervals)
  const extraTiles = buildExtraTiles(features, t, showAdvancedMetrics)

  const hasWave = wave.length >= 10
  const hasPoincare = nn.length >= 10
  const hasSqi = typeof features.sqi_ok === "boolean"

  if (!hasWave && !hasPoincare && !hasSqi && extraTiles.length === 0) return null

  const waveData = wave.map((v, i) => ({ i, v }))
  const poincareData = nn.slice(0, -1).map((x, i) => ({ x, y: nn[i + 1] }))
  const nnMin = hasPoincare ? Math.min(...nn) : 0
  const nnMax = hasPoincare ? Math.max(...nn) : 0
  const pad = Math.max(30, (nnMax - nnMin) * 0.1)
  const domain: [number, number] = [Math.max(0, nnMin - pad), nnMax + pad]

  return (
    <div className="space-y-3">
      {/* Sóng mạch PPG */}
      {hasWave && (
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-border">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-1.5">
            <span className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-primary-500" />
              {t("measurementVisuals.wave.title")}
            </span>
            <SqiBadge features={features} />
          </div>
          <div className="h-36">
            {!recharts ? (
              <div className="h-full w-full rounded-xl bg-slate-100/70 animate-pulse" />
            ) : (
              <recharts.ResponsiveContainer width="100%" height="100%">
                <recharts.AreaChart data={waveData} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                  <defs>
                    <linearGradient id="ppgWaveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-primary-500)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--color-primary-500)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <recharts.XAxis dataKey="i" hide />
                  <recharts.YAxis hide domain={[0, 100]} />
                  <recharts.Area
                    type="monotone"
                    dataKey="v"
                    stroke="var(--color-primary-500)"
                    strokeWidth={1.6}
                    fill="url(#ppgWaveFill)"
                    isAnimationActive={false}
                    dot={false}
                  />
                </recharts.AreaChart>
              </recharts.ResponsiveContainer>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground mt-1">
            {t("measurementVisuals.wave.hint")}
          </p>
        </div>
      )}

      {/* Chỉ số bổ sung của phiên đo */}
      {extraTiles.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {extraTiles.map((tile) => {
            const Icon = tile.icon
            return (
              <div key={tile.key} className="p-3.5 rounded-2xl bg-slate-50 border border-border">
                <span className="text-xs text-muted-foreground font-medium flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-primary-500" />
                  {tile.label}
                </span>
                <div className="text-lg font-bold text-foreground mt-1">
                  {tile.value}{" "}
                  {tile.unit && <span className="text-xs font-normal text-muted-foreground">{tile.unit}</span>}
                </div>
                {tile.note && (
                  <span className="text-[10px] text-muted-foreground block mt-0.5">{tile.note}</span>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Poincaré + chú giải */}
      {hasPoincare && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-border">
            <span className="text-xs font-semibold text-foreground uppercase tracking-wider block mb-1.5">
              {t("measurementVisuals.poincare.title")}
            </span>
            <div className="h-52">
              {!recharts ? (
                <div className="h-full w-full rounded-xl bg-slate-100/70 animate-pulse" />
              ) : (
                <recharts.ResponsiveContainer width="100%" height="100%">
                  <recharts.ScatterChart margin={{ top: 6, right: 10, bottom: 14, left: 2 }}>
                    <recharts.CartesianGrid strokeOpacity={0.15} />
                    <recharts.XAxis
                      type="number"
                      dataKey="x"
                      domain={domain}
                      tick={{ fontSize: 10 }}
                      label={{ value: "NN(n) — ms", position: "insideBottom", offset: -8, fontSize: 10 }}
                    />
                    <recharts.YAxis
                      type="number"
                      dataKey="y"
                      domain={domain}
                      tick={{ fontSize: 10 }}
                      width={42}
                    />
                    <recharts.ReferenceLine
                      segment={[
                        { x: domain[0], y: domain[0] },
                        { x: domain[1], y: domain[1] },
                      ]}
                      stroke="var(--color-slate-400)"
                      strokeDasharray="4 4"
                    />
                    <recharts.Scatter
                      data={poincareData}
                      fill="var(--color-primary-700)"
                      fillOpacity={0.65}
                      isAnimationActive={false}
                    />
                  </recharts.ScatterChart>
                </recharts.ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-border flex flex-col justify-center gap-2">
            <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
              {t("measurementVisuals.poincare.howToRead")}
            </span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <Trans t={t} i18nKey="measurementVisuals.poincare.dotExplain" components={{ b: <b /> }} />
            </p>
            <ul className="text-xs text-muted-foreground leading-relaxed space-y-1 list-disc pl-4">
              <li>
                <Trans t={t} i18nKey="measurementVisuals.poincare.tight" components={{ b: <b /> }} />
              </li>
              <li>
                <Trans t={t} i18nKey="measurementVisuals.poincare.scattered" components={{ b: <b /> }} />
              </li>
            </ul>
            <p className="text-[11px] text-muted-foreground">
              {t("measurementVisuals.poincare.basedOn", { count: nn.length })}
            </p>
          </div>
        </div>
      )}

      {/* Chỉ có SQI (không có đồ thị nào) */}
      {!hasWave && !hasPoincare && hasSqi && (
        <div className="flex items-center">
          <SqiBadge features={features} />
        </div>
      )}
    </div>
  )
}
