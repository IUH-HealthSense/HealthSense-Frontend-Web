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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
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
  const latestSdnn = latestRecord?.hrvFeatures?.SDNN ? Number(latestRecord.hrvFeatures.SDNN) : null

  // Total summary counts
  const totalNormal = stats?.totalNormal || 0
  const totalAfib = stats?.totalAfibRisk || 0
  const totalSuspected = stats?.totalAfibSuspected || 0
  const totalUncertain = stats?.totalUncertain || 0
  const totalScreenings = totalNormal + totalAfib + totalSuspected + totalUncertain

  // Nội dung nằm trong <PageBody> của trang Tổng quan (PageBody lo khoảng cách giữa các khối)
  return (
    <>
      {/* Top Greeting Banner */}
      <MemberGreetingBanner />

      {/* 4 Overview Stat Cards — Precision Cardio Flagship (màu ngữ nghĩa y khoa rõ nét, thanh nhấn trên, số tabular sắc nét) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Latest Heart Rate */}
        <Card className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-card shadow-card transition-all hover:-translate-y-0.5 hover:border-danger-200">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-danger-500 to-danger-400" aria-hidden="true" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("memberDashboard.latestMeasurement")}</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-50 text-danger-600 ring-1 ring-danger-200/80">
              <HsHeartPulseIcon className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {latestHr ? `${latestHr} ` : "-- "}
              <span className="text-xs font-semibold text-danger-600">BPM</span>
            </div>
            {latestRecord ? (
              <span className="text-xs text-muted-foreground block truncate">
                {formatRecordDate(latestRecord.createdAt)}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground block">{t("memberDashboard.noData")}</span>
            )}
          </CardContent>
        </Card>

        {/* Latest AFib Risk Assessment */}
        <Card className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-card shadow-card transition-all hover:-translate-y-0.5 hover:border-primary-200">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-600 to-cyan-500" aria-hidden="true" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("memberDashboard.afibProbability")}</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 ring-1 ring-primary-200/80">
              <HsAfibRadarIcon className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {latestRecord?.confidence !== null && latestRecord?.confidence !== undefined
                ? `${(latestRecord.confidence * 100).toFixed(1)}%`
                : "--"}
            </div>
            {latestMeta ? (
              <span className={`inline-flex items-center justify-center px-3 py-0.5 rounded-full text-xs font-semibold border ${latestMeta.badgeClass}`}>
                {latestMeta.badgeText}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground block">{t("memberDashboard.noAssessment")}</span>
            )}
          </CardContent>
        </Card>

        {/* HRV Metrics (RMSSD & SDNN) */}
        <Card className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-card shadow-card transition-all hover:-translate-y-0.5 hover:border-cyan-200">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-600 to-cyan-400" aria-hidden="true" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("memberDashboard.hrvRmssd")}</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/80">
              <HsHrvWaveIcon className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {latestRmssd ? `${formatHrvNumber(latestRmssd, 1)} ` : "-- "}
              <span className="text-xs font-semibold text-cyan-700">ms</span>
            </div>
            <span className="text-xs text-muted-foreground block tabular-nums">
              SDNN: {latestSdnn ? `${formatHrvNumber(latestSdnn, 1)} ms` : "--"}
            </span>
          </CardContent>
        </Card>

        {/* Total Screenings Summary */}
        <Card className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-card shadow-card transition-all hover:-translate-y-0.5 hover:border-success-200">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-success-600 to-success-400" aria-hidden="true" />
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("memberDashboard.totalScreenings")}</span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 text-success-700 ring-1 ring-success-200/80">
              <HsScreeningCheckIcon className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              <AnimatedNumber value={totalScreenings} /> <span className="text-xs font-semibold text-success-700">{t("memberDashboard.timesUnit")}</span>
            </div>
            <span className="text-xs text-muted-foreground block truncate">
              {t("memberDashboard.screeningsBreakdown", { normal: totalNormal, warning: totalAfib + totalSuspected })}
            </span>
          </CardContent>
        </Card>
      </div>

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
          <Card className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
              <div>
                <CardTitle className="text-base font-bold text-foreground">
                  {t("memberDashboard.recent.title")}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground mt-0.5">
                  {t("memberDashboard.recent.description")}
                </CardDescription>
              </div>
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

      {/* Nhịp sống khỏe mỗi ngày: thẻ minh hoạ vận động cùng bạn bè, bữa ăn gia đình & bác sĩ đồng hành */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-slate-900">
            {t("common:lifestyle.dashboardTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("common:lifestyle.dashboardSubtitle")}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <LifestyleNavCard
            art="friendsJogging"
            tone="cyan"
            badge={t("common:lifestyle.cards.active.badge")}
            title={t("common:lifestyle.cards.active.title")}
            description={t("common:lifestyle.cards.active.description")}
            cta={t("common:lifestyle.cards.active.cta")}
            to="/app/general/afib-history"
          />
          <LifestyleNavCard
            art="familyMeal"
            tone="warning"
            badge={t("common:lifestyle.cards.nutrition.badge")}
            title={t("common:lifestyle.cards.nutrition.title")}
            description={t("common:lifestyle.cards.nutrition.description")}
            cta={t("common:lifestyle.cards.nutrition.cta")}
            to="/app/general/nutrition"
          />
          <LifestyleNavCard
            art="doctorFamilyCare"
            tone="lavender"
            badge={t("common:lifestyle.cards.care.badge")}
            title={t("common:lifestyle.cards.care.title")}
            description={t("common:lifestyle.cards.care.description")}
            cta={t("common:lifestyle.cards.care.cta")}
            to="/app/general/consultations"
          />
          <LifestyleNavCard
            art="friendsYoga"
            tone="success"
            badge={t("common:lifestyle.cards.balance.badge")}
            title={t("common:lifestyle.cards.balance.title")}
            description={t("common:lifestyle.cards.balance.description")}
            cta={t("common:lifestyle.cards.balance.cta")}
            to="/app/general/statistics/health"
          />
        </div>
      </section>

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
