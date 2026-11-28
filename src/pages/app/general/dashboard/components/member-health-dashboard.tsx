import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import {
  ChevronRight,
  Eye,
} from "lucide-react"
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
import { 
  getPredictionMeta, 
  formatHrvNumber, 
  formatRecordDate 
} from "@/lib"
import type { MemberHealthRecord, HealthStatisticsResponse } from "@/types/health-record"

export function MemberHealthDashboard() {
  const { t } = useTranslation("health")
  const navigate = useNavigate()

  // State for stats & recent records
  const [stats, setStats] = useState<HealthStatisticsResponse | null>(null)
  const [recentRecords, setRecentRecords] = useState<MemberHealthRecord[]>([])
  const [loading, setLoading] = useState(true)

  // Modal states
  const [selectedRecord, setSelectedRecord] = useState<MemberHealthRecord | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  // Fetch Dashboard Data (Statistics + Recent Records)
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

  // Latest record for summary cards
  const latestRecord = recentRecords.length > 0 ? recentRecords[0] : null
  const latestMeta = latestRecord ? getPredictionMeta(latestRecord.predictionLabel, latestRecord.status) : null
  const latestHr = latestRecord?.hrvFeatures?.HR_mean ? Math.round(Number(latestRecord.hrvFeatures.HR_mean)) : null
  const latestRmssd = latestRecord?.hrvFeatures?.RMSSD ? Number(latestRecord.hrvFeatures.RMSSD) : null

  // Total summary counts
  const totalNormal = stats?.totalNormal || 0
  const totalAfib = stats?.totalAfibRisk || 0
  const totalSuspected = stats?.totalAfibSuspected || 0
  const totalUncertain = stats?.totalUncertain || 0
  const totalScreenings = totalNormal + totalAfib + totalSuspected + totalUncertain

  // Nội dung nằm trong <PageBody> của trang Tổng quan:
  // Greeting Banner → Tổng quan sức khỏe (thẻ màu pastel gọn) → Chăm sóc hằng ngày → Lịch sử & Biểu đồ nhiệt
  return (
    <>
      {/* Top Greeting Banner */}
      <MemberGreetingBanner />

      {/* 4 Overview Stat Cards — nền pastel màu riêng đồng bộ Mobile, gọn nhẹ ít chữ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Latest Heart Rate — Warm Coral Peach */}
        <Card className="relative overflow-hidden rounded-3xl border border-danger-200/90 bg-gradient-to-br from-[#ffe7e2] to-[#fff4f1] shadow-card transition-all hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 text-danger-600 shadow-2xs ring-1 ring-danger-200/70">
              <HsHeartPulseIcon className="h-5 w-5" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wide text-danger-800 truncate">
              {t("memberDashboard.latestMeasurement")}
            </span>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {latestHr ? `${latestHr} ` : "-- "}
              <span className="text-xs font-bold text-danger-700">BPM</span>
            </div>
          </CardContent>
        </Card>

        {/* Latest AFib Risk Assessment — Soft Sky Blue */}
        <Card className="relative overflow-hidden rounded-3xl border border-primary-200/90 bg-gradient-to-br from-[#e1efff] to-[#f1f7ff] shadow-card transition-all hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 text-primary-600 shadow-2xs ring-1 ring-primary-200/70">
              <HsAfibRadarIcon className="h-5 w-5" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wide text-primary-800 truncate">
              {t("memberDashboard.afibProbability")}
            </span>
          </CardHeader>
          <CardContent className="pt-0 flex flex-wrap items-center gap-2">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {latestRecord?.confidence !== null && latestRecord?.confidence !== undefined
                ? `${(latestRecord.confidence * 100).toFixed(1)}%`
                : "--"}
            </div>
            {latestMeta ? (
              <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-bold border bg-white/90 ${latestMeta.badgeClass}`}>
                {latestMeta.badgeText}
              </span>
            ) : null}
          </CardContent>
        </Card>

        {/* HRV Metrics (RMSSD) — Soft Lavender */}
        <Card className="relative overflow-hidden rounded-3xl border border-lavender-200/90 bg-gradient-to-br from-[#ede7ff] to-[#f6f3ff] shadow-card transition-all hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 text-lavender-600 shadow-2xs ring-1 ring-lavender-200/70">
              <HsHrvWaveIcon className="h-5 w-5" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wide text-lavender-700 truncate">
              {t("memberDashboard.hrvRmssd")}
            </span>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {latestRmssd ? `${formatHrvNumber(latestRmssd, 1)} ` : "-- "}
              <span className="text-xs font-bold text-lavender-700">ms</span>
            </div>
          </CardContent>
        </Card>

        {/* Total Screenings Summary — Fresh Mint */}
        <Card className="relative overflow-hidden rounded-3xl border border-success-200/90 bg-gradient-to-br from-[#def8ec] to-[#effbf6] shadow-card transition-all hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader className="flex flex-row items-center gap-3 pb-2">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 text-success-700 shadow-2xs ring-1 ring-success-200/70">
              <HsScreeningCheckIcon className="h-5 w-5" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wide text-success-800 truncate">
              {t("memberDashboard.totalScreenings")}
            </span>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              <AnimatedNumber value={totalScreenings} />{" "}
              <span className="text-xs font-bold text-success-700">{t("memberDashboard.timesUnit")}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chăm sóc hằng ngày — đồng bộ vị trí & giao diện gọn ít chữ như Mobile */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold tracking-tight text-slate-900">
          {t("common:lifestyle.dashboardTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <LifestyleNavCard
            art="friendsJogging"
            tone="cyan"
            badge={t("common:lifestyle.cards.active.badge")}
            title={t("common:lifestyle.cards.active.title")}
            cta={t("common:lifestyle.cards.active.cta")}
            to="/app/general/afib-history"
          />
          <LifestyleNavCard
            art="familyMeal"
            tone="warning"
            badge={t("common:lifestyle.cards.nutrition.badge")}
            title={t("common:lifestyle.cards.nutrition.title")}
            cta={t("common:lifestyle.cards.nutrition.cta")}
            to="/app/general/nutrition"
          />
          <LifestyleNavCard
            art="doctorFamilyCare"
            tone="lavender"
            badge={t("common:lifestyle.cards.care.badge")}
            title={t("common:lifestyle.cards.care.title")}
            cta={t("common:lifestyle.cards.care.cta")}
            to="/app/general/consultations"
          />
          <LifestyleNavCard
            art="friendsYoga"
            tone="success"
            badge={t("common:lifestyle.cards.balance.badge")}
            title={t("common:lifestyle.cards.balance.title")}
            cta={t("common:lifestyle.cards.balance.cta")}
            to="/app/general/statistics/health"
          />
        </div>
      </section>

      {/* 2-Column Grid: Health Heatmap Calendar (Left) vs Recent Screenings Table (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Heatmap Calendar (6 cols) */}
        <div className="lg:col-span-6 space-y-6 flex flex-col justify-start">
          <HealthHeatmapCalendar
            onSelectRecord={(rec) => {
              setSelectedRecord(rec)
              setIsDetailOpen(true)
            }}
          />
        </div>

        {/* Right Column: Recent Screenings Table (6 cols) */}
        <div className="lg:col-span-6 space-y-6 flex flex-col justify-start">
          {/* Recent Screenings Table */}
          <Card className="flex flex-col justify-between overflow-hidden rounded-3xl border border-border/70 bg-card shadow-card">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border py-4">
              <CardTitle className="text-base font-extrabold text-foreground">
                {t("memberDashboard.recent.title")}
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate("/app/general/afib-history")}
                className="text-xs font-semibold text-primary hover:bg-slate-50 rounded-xl gap-1 cursor-pointer"
              >
                <span>{t("memberDashboard.recent.viewAll")}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>

            <CardContent className="p-0 flex-1 flex flex-col justify-between">
              {loading ? (
                <div className="p-6 space-y-3">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-10 bg-slate-100 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : recentRecords.length === 0 ? (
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
                      {recentRecords.map((record) => {
                        const meta = getPredictionMeta(record.predictionLabel, record.status)
                        const hr = record.hrvFeatures?.HR_mean ? Math.round(Number(record.hrvFeatures.HR_mean)) : null
                        const confPct = record.confidence !== null && record.confidence !== undefined 
                          ? (record.confidence * 100).toFixed(1) 
                          : null

                        return (
                          <tr 
                            key={record.id}
                            onClick={() => {
                              setSelectedRecord(record)
                              setIsDetailOpen(true)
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
                                  setSelectedRecord(record)
                                  setIsDetailOpen(true)
                                }}
                                className="h-8 px-3 rounded-xl bg-white border border-border text-foreground hover:bg-slate-50 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs"
                              >
                                <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                                <span>{t("memberDashboard.recent.viewDetails")}</span>
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modals */}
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
