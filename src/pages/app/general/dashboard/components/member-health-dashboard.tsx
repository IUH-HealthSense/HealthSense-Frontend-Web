import { useState, useEffect, useCallback, type ReactNode } from "react"
import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { ChevronRight, Eye } from "lucide-react"
import {
  HsAfibRadarIcon,
  HsHeartPulseIcon,
  HsHrvWaveIcon,
  HsScreeningCheckIcon,
} from "@/components/icons/health-icons"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { healthRecordApi } from "@/services"
import { HealthRecordDetailModal } from "@/pages/app/general/afib-history/components/HealthRecordDetailModal"
import { HealthHeatmapCalendar } from "./health-heatmap-calendar"
import { MemberGreetingBanner } from "./member-greeting-banner"
import { IllustratedEmptyState, LifestyleNavCard } from "@/components/illustrations/lifestyle"
import { AnimatedNumber } from "@/components/custom/AnimatedNumber"
import { getPredictionMeta, formatHrvNumber, formatRecordDate } from "@/lib"
import type { MemberHealthRecord, HealthStatisticsResponse } from "@/types/health-record"

const RECENT_SKELETON_KEYS = ["r-sk-1", "r-sk-2", "r-sk-3", "r-sk-4"] as const

const LIFESTYLE_CARDS = [
  { key: "active", art: "friendsJogging", tone: "cyan", to: "/app/general/sports" },
  { key: "nutrition", art: "familyMeal", tone: "warning", to: "/app/general/nutrition" },
  { key: "care", art: "doctorFamilyCare", tone: "lavender", to: "/app/general/consultations" },
  { key: "balance", art: "friendsYoga", tone: "success", to: "/app/general/statistics/health" },
] as const

function deriveDashboardSummary(
  stats: HealthStatisticsResponse | null,
  recentRecords: MemberHealthRecord[]
) {
  const latestRecord = recentRecords[0] ?? null
  const latestMeta = latestRecord
    ? getPredictionMeta(latestRecord.predictionLabel, latestRecord.status)
    : null
  const latestHr = latestRecord?.hrvFeatures?.HR_mean
    ? Math.round(Number(latestRecord.hrvFeatures.HR_mean))
    : null
  const latestRmssd = latestRecord?.hrvFeatures?.RMSSD
    ? Number(latestRecord.hrvFeatures.RMSSD)
    : null
  const latestConfidencePct =
    latestRecord?.confidence !== null && latestRecord?.confidence !== undefined
      ? `${(latestRecord.confidence * 100).toFixed(1)}%`
      : "--"

  const totalScreenings =
    (stats?.totalNormal || 0) +
    (stats?.totalAfibRisk || 0) +
    (stats?.totalAfibSuspected || 0) +
    (stats?.totalUncertain || 0)

  return { latestMeta, latestHr, latestRmssd, latestConfidencePct, totalScreenings }
}

function OverviewStatCard({
  icon,
  iconBgClass,
  label,
  contentClassName,
  children,
}: {
  icon: ReactNode
  iconBgClass: string
  label: string
  contentClassName?: string
  children: ReactNode
}) {
  return (
    <Card className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-card transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-md">
      <CardHeader className="flex flex-row items-center gap-3 pb-2">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${iconBgClass}`}>
          {icon}
        </div>
        <span className="text-xs font-extrabold uppercase tracking-wide text-slate-600 truncate">
          {label}
        </span>
      </CardHeader>
      <CardContent className={`pt-0 ${contentClassName ?? ""}`}>{children}</CardContent>
    </Card>
  )
}

function DashboardOverviewCards({
  stats,
  recentRecords,
}: {
  stats: HealthStatisticsResponse | null
  recentRecords: MemberHealthRecord[]
}) {
  const { t } = useTranslation("health")
  const { latestMeta, latestHr, latestRmssd, latestConfidencePct, totalScreenings } =
    deriveDashboardSummary(stats, recentRecords)

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <OverviewStatCard
        icon={<HsHeartPulseIcon className="h-5 w-5" />}
        iconBgClass="bg-danger-50 text-danger-600 ring-danger-200/60"
        label={t("memberDashboard.latestMeasurement")}
      >
        <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
          {latestHr ? `${latestHr} ` : "-- "}
          <span className="text-xs font-bold text-slate-500">BPM</span>
        </div>
      </OverviewStatCard>

      <OverviewStatCard
        icon={<HsAfibRadarIcon className="h-5 w-5" />}
        iconBgClass="bg-primary-50 text-primary-600 ring-primary-200/60"
        label={t("memberDashboard.afibProbability")}
        contentClassName="flex flex-wrap items-center gap-2"
      >
        <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
          {latestConfidencePct}
        </div>
        {latestMeta ? (
          <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-bold border bg-white ${latestMeta.badgeClass}`}>
            {latestMeta.badgeText}
          </span>
        ) : null}
      </OverviewStatCard>

      <OverviewStatCard
        icon={<HsHrvWaveIcon className="h-5 w-5" />}
        iconBgClass="bg-lavender-50 text-lavender-600 ring-lavender-200/60"
        label={t("memberDashboard.hrvRmssd")}
      >
        <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
          {latestRmssd ? `${formatHrvNumber(latestRmssd, 1)} ` : "-- "}
          <span className="text-xs font-bold text-slate-500">ms</span>
        </div>
      </OverviewStatCard>

      <OverviewStatCard
        icon={<HsScreeningCheckIcon className="h-5 w-5" />}
        iconBgClass="bg-success-50 text-success-700 ring-success-200/60"
        label={t("memberDashboard.totalScreenings")}
      >
        <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
          <AnimatedNumber value={totalScreenings} />{" "}
          <span className="text-xs font-bold text-slate-500">{t("memberDashboard.timesUnit")}</span>
        </div>
      </OverviewStatCard>
    </div>
  )
}

function DailyCareSection() {
  const { t } = useTranslation("health")
  return (
    <section className="space-y-3">
      <h2 className="text-base font-extrabold tracking-tight text-slate-900">
        {t("common:lifestyle.dashboardTitle")}
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {LIFESTYLE_CARDS.map(({ key, art, tone, to }) => (
          <LifestyleNavCard
            key={key}
            art={art}
            tone={tone}
            badge={t(`common:lifestyle.cards.${key}.badge`)}
            title={t(`common:lifestyle.cards.${key}.title`)}
            cta={t(`common:lifestyle.cards.${key}.cta`)}
            to={to}
          />
        ))}
      </div>
    </section>
  )
}

function RecentScreeningRow({
  record,
  onSelect,
}: {
  record: MemberHealthRecord
  onSelect: (record: MemberHealthRecord) => void
}) {
  const { t } = useTranslation("health")
  const meta = getPredictionMeta(record.predictionLabel, record.status)
  const hr = record.hrvFeatures?.HR_mean ? Math.round(Number(record.hrvFeatures.HR_mean)) : null
  const confPct =
    record.confidence !== null && record.confidence !== undefined
      ? (record.confidence * 100).toFixed(1)
      : null

  return (
    <tr
      tabIndex={0}
      onClick={() => onSelect(record)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect(record)
        }
      }}
      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
    >
      <td className="py-3 px-4">
        <div className="font-semibold text-foreground group-hover:text-primary transition-colors">
          {formatRecordDate(record.createdAt)}
        </div>
        <span className="text-[11px] text-muted-foreground truncate block max-w-[140px]">
          {record.fileName}
        </span>
      </td>

      <td className="py-3 px-4">
        <span className={`inline-flex items-center justify-center w-32 py-1 rounded-full text-xs font-bold border shadow-2xs ${meta.badgeClass}`}>
          {meta.badgeText}
        </span>
      </td>

      <td className="py-3 px-4 text-center">
        <div className="font-bold text-foreground">
          {confPct !== null ? `${confPct}%` : "--"}
        </div>
        <span className="text-[11px] text-muted-foreground block">
          {hr ? `${hr} BPM` : ""}
        </span>
      </td>

      <td className="py-3 px-4 text-right">
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()
            onSelect(record)
          }}
          className="h-8 px-3 rounded-xl bg-white border border-border text-foreground hover:bg-slate-50 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs"
        >
          <Eye className="w-3.5 h-3.5 text-muted-foreground" />
          <span>{t("memberDashboard.recent.viewDetails")}</span>
        </Button>
      </td>
    </tr>
  )
}

function RecentScreeningsCard({
  loading,
  records,
  onSelectRecord,
  onViewAll,
}: {
  loading: boolean
  records: MemberHealthRecord[]
  onSelectRecord: (record: MemberHealthRecord) => void
  onViewAll: () => void
}) {
  const { t } = useTranslation("health")
  return (
    <Card className="flex flex-col justify-between overflow-hidden rounded-3xl border border-border/70 bg-card shadow-card">
      <CardHeader className="flex flex-row items-center justify-between border-b border-border py-4">
        <CardTitle className="text-base font-extrabold text-foreground">
          {t("memberDashboard.recent.title")}
        </CardTitle>
        <Button
          variant="ghost"
          size="sm"
          onClick={onViewAll}
          className="text-xs font-semibold text-primary hover:bg-slate-50 rounded-xl gap-1 cursor-pointer"
        >
          <span>{t("memberDashboard.recent.viewAll")}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </CardHeader>

      <CardContent className="p-0 flex-1 flex flex-col justify-between">
        {loading ? (
          <div className="p-6 space-y-3">
            {RECENT_SKELETON_KEYS.map((key) => (
              <div key={key} className="h-10 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="p-4">
            <IllustratedEmptyState
              compact
              art="friendsParkTea"
              tone="warning"
              title={t("memberDashboard.recent.empty")}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground font-semibold bg-slate-50/50">
                  <th className="py-3 px-4">{t("memberDashboard.recent.measuredAt")}</th>
                  <th className="py-3 px-4">{t("memberDashboard.recent.aiConclusion")}</th>
                  <th className="py-3 px-4 text-center">{t("memberDashboard.recent.afibProbability")}</th>
                  <th className="py-3 px-4 text-right">{t("memberDashboard.recent.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-medium">
                {records.map((record) => (
                  <RecentScreeningRow key={record.id} record={record} onSelect={onSelectRecord} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function MemberHealthDashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<HealthStatisticsResponse | null>(null)
  const [recentRecords, setRecentRecords] = useState<MemberHealthRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedRecord, setSelectedRecord] = useState<MemberHealthRecord | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  const loadDashboardData = useCallback(async () => {
    setLoading(true)
    try {
      const [statsRes, recordsRes] = await Promise.all([
        healthRecordApi.getHealthStatistics({ timezone: "Asia/Ho_Chi_Minh" }),
        healthRecordApi.getMyRecords({ page: 1, size: 5 }),
      ])
      setStats(statsRes.data || null)
      setRecentRecords(recordsRes.data?.content || [])
    } catch (err) {
      console.error("Failed to load dashboard data:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboardData()
  }, [loadDashboardData])

  const openDetail = (record: MemberHealthRecord) => {
    setSelectedRecord(record)
    setIsDetailOpen(true)
  }

  return (
    <>
      <MemberGreetingBanner />
      <DashboardOverviewCards stats={stats} recentRecords={recentRecords} />
      <DailyCareSection />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-6 flex flex-col justify-start">
          <HealthHeatmapCalendar onSelectRecord={openDetail} />
        </div>

        <div className="lg:col-span-6 space-y-6 flex flex-col justify-start">
          <RecentScreeningsCard
            loading={loading}
            records={recentRecords}
            onSelectRecord={openDetail}
            onViewAll={() => navigate("/app/general/afib-history")}
          />
        </div>
      </div>

      <HealthRecordDetailModal
        record={selectedRecord}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false)
          setSelectedRecord(null)
        }}
      />
    </>
  )
}
