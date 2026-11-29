import { useTranslation } from "react-i18next"
import { Sparkles, CheckCircle2, AlertTriangle, ArrowUpRight, ArrowDownRight } from "lucide-react"
import type { HRVFeatures, XaiBaseModel, XaiExplanation } from "@/types/health-record"

interface XaiExplanationCardProps {
  features: HRVFeatures
}

const FEATURE_META: Record<string, { labelKey: string; unit: string; decimals: number }> = {
  PPG_AC: { labelKey: "recordDetail.xai.features.PPG_AC", unit: "", decimals: 3 },
  RMSSD: { labelKey: "recordDetail.xai.features.RMSSD", unit: "ms", decimals: 1 },
  SDNN: { labelKey: "recordDetail.xai.features.SDNN", unit: "ms", decimals: 1 },
  SD1: { labelKey: "recordDetail.xai.features.SD1", unit: "ms", decimals: 1 },
  SD2: { labelKey: "recordDetail.xai.features.SD2", unit: "ms", decimals: 1 },
  SampEn: { labelKey: "recordDetail.xai.features.SampEn", unit: "", decimals: 2 },
  pNN50: { labelKey: "recordDetail.xai.features.pNN50", unit: "%", decimals: 1 },
  NN50: { labelKey: "recordDetail.xai.features.NN50", unit: "", decimals: 0 },
  HR_mean: { labelKey: "recordDetail.xai.features.HR_mean", unit: "BPM", decimals: 0 },
  Mean_NN: { labelKey: "recordDetail.xai.features.Mean_NN", unit: "ms", decimals: 0 },
  CV: { labelKey: "recordDetail.xai.features.CV", unit: "", decimals: 3 },
  HF: { labelKey: "recordDetail.xai.features.HF", unit: "", decimals: 2 },
  HF_norm: { labelKey: "recordDetail.xai.features.HF_norm", unit: "%", decimals: 1 },
  Total_Power: { labelKey: "recordDetail.xai.features.Total_Power", unit: "", decimals: 1 },
}

const MODEL_DISPLAY_NAME: Record<string, string> = {
  ExtraTrees: "ExtraTrees",
  RandomForest: "Random Forest",
  XGBoost: "XGBoost",
  LightGBM: "LightGBM",
  CatBoost: "CatBoost",
  et: "ExtraTrees",
  rf: "Random Forest",
  xgb: "XGBoost",
  lgbm: "LightGBM",
}

function resolveExplanation(features: HRVFeatures): XaiExplanation | null {
  const explicit = features.xaiExplanation ?? features.windowAnalysis?.xaiExplanation
  if (explicit && (explicit.baseModels?.length > 0 || explicit.topFactors?.length > 0)) {
    return explicit
  }

  // Fallback tương thích ngược cho bản ghi cũ đã có baseProbabilities trong windowAnalysis
  const windows = features.windowAnalysis?.windows?.filter(
    (w) => w.accepted && w.baseProbabilities && Object.keys(w.baseProbabilities).length > 0
  )
  if (!windows || windows.length === 0) {
    return null
  }
  const decisive = windows.reduce((best, cur) =>
    (cur.pMeta ?? 0) > (best.pMeta ?? 0) ? cur : best
  )
  const baseModels: XaiBaseModel[] = Object.entries(decisive.baseProbabilities ?? {}).map(
    ([name, probability]) => ({ name, probability })
  )
  const sigma = typeof decisive.sigmaDis === "number" ? decisive.sigmaDis : null
  const consensus =
    sigma === null ? null : sigma <= 0.05 ? "high" : sigma <= 0.12 ? "moderate" : "low"

  return {
    method: "ensemble_consensus",
    windowIndex: decisive.index,
    windowRangeS: [decisive.startS, decisive.endS],
    pMeta: decisive.pMeta ?? null,
    sigmaDis: sigma,
    consensus,
    baseModels,
    topFactors: [],
  }
}

export function XaiExplanationCard({ features }: XaiExplanationCardProps) {
  const { t } = useTranslation("health")
  const xai = resolveExplanation(features)
  if (!xai) return null

  const maxAbsContribution = Math.max(
    0.05,
    ...(xai.topFactors ?? []).map((f) => Math.abs(f.contribution))
  )

  const consensusBadgeClass =
    xai.consensus === "high"
      ? "bg-success-50 text-success-700 border-success-200"
      : xai.consensus === "moderate"
        ? "bg-warning-50 text-warning-700 border-warning-200"
        : "bg-danger-50 text-danger-700 border-danger-200"

  const consensusText =
    xai.consensus === "high"
      ? t("recordDetail.xai.consensusHigh")
      : xai.consensus === "moderate"
        ? t("recordDetail.xai.consensusModerate")
        : t("recordDetail.xai.consensusLow")

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-4 shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary-600" />
            <span>{t("recordDetail.xai.title")}</span>
          </h4>
          <p className="text-[11px] text-slate-500">
            {xai.windowRangeS
              ? t("recordDetail.xai.subtitleWindow", {
                  start: Math.round(xai.windowRangeS[0]),
                  end: Math.round(xai.windowRangeS[1]),
                })
              : t("recordDetail.xai.subtitle")}
          </p>
        </div>

        {xai.consensus && typeof xai.sigmaDis === "number" && (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${consensusBadgeClass}`}
          >
            {xai.consensus === "high" ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <AlertTriangle className="w-3 h-3" />
            )}
            <span>
              {consensusText} (σ = {xai.sigmaDis.toFixed(3)})
            </span>
          </span>
        )}
      </div>

      {/* 3 Base Models Consensus */}
      {xai.baseModels && xai.baseModels.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600">
            {t("recordDetail.xai.baseModelsTitle")}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {xai.baseModels.map((model) => {
              const pct = Math.min(100, Math.max(0, model.probability * 100))
              const barColor =
                pct >= 70
                  ? "bg-danger-500"
                  : pct >= 40
                    ? "bg-warning-500"
                    : "bg-success-500"
              return (
                <div
                  key={model.name}
                  className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {MODEL_DISPLAY_NAME[model.name] ?? model.name}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${pct.toFixed(1)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Top Contributing Features (TreeSHAP / Tree Path Attribution) */}
      {xai.topFactors && xai.topFactors.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600">
              {t("recordDetail.xai.factorsTitle")}
            </span>
            <div className="flex items-center gap-3 text-[10px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-danger-500" />
                {t("recordDetail.xai.legendAfib")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-success-500" />
                {t("recordDetail.xai.legendNormal")}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {xai.topFactors.map((factor) => {
              const meta = FEATURE_META[factor.feature]
              const displayLabel = meta ? t(meta.labelKey) : factor.feature
              const formattedVal = meta
                ? `${factor.value.toFixed(meta.decimals)}${meta.unit ? ` ${meta.unit}` : ""}`
                : factor.value.toFixed(2)
              const pctImpact = factor.contribution * 100
              const widthPct = Math.max(
                6,
                Math.min(100, (Math.abs(factor.contribution) / maxAbsContribution) * 100)
              )
              const isAfib = factor.direction === "afib"

              return (
                <div
                  key={factor.feature}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-900 truncate">
                        {displayLabel}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">
                        ({factor.feature} = {formattedVal})
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-0.5 font-bold tabular-nums shrink-0 ${
                        isAfib ? "text-danger-600" : "text-success-700"
                      }`}
                    >
                      {isAfib ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      {pctImpact >= 0 ? `+${pctImpact.toFixed(1)}%` : `${pctImpact.toFixed(1)}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isAfib ? "bg-danger-500" : "bg-success-500"
                      }`}
                      style={{ width: `${widthPct.toFixed(1)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <p className="text-[11px] text-slate-500 leading-relaxed">{t("recordDetail.xai.note")}</p>
    </div>
  )
}
