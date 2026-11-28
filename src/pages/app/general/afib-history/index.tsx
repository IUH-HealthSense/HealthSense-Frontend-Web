import { useState, useEffect, useCallback } from "react"
import { useTranslation } from "react-i18next"
import {
  HeartPulse,
  Search,
  RefreshCw,
  Plus,
  Eye,
  LayoutList,
  LayoutGrid
} from "lucide-react"

import { Page, PageBody, PageFooter, PageHeader } from "@/components/layout/page"
import { IllustratedEmptyState, LifestyleStripBanner } from "@/components/illustrations/lifestyle"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PaginationControl } from "@/components/custom/PaginationControl"
import { healthRecordApi } from "@/services"
import { HealthRecordDetailModal } from "@/pages/app/general/afib-history/components/HealthRecordDetailModal"
import { UploadMeasurementModal } from "@/pages/app/general/afib-history/components/UploadMeasurementModal"
import { PREDICTION_LABEL_CONFIG } from "@/constants"
import {
  getPredictionMeta,
  formatRecordDate,
  formatHrvNumber,
} from "@/lib"
import type { MemberHealthRecord } from "@/types/health-record"

export default function AfibHistoryPage() {
  const { t } = useTranslation("health")
  const [records, setRecords] = useState<MemberHealthRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // View mode state (default to "table")
  const [viewMode, setViewMode] = useState<"table" | "card">("table")

  // Pagination state
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  // Filter state
  const [searchKeyword, setSearchKeyword] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")

  // Modal states
  const [selectedRecord, setSelectedRecord] = useState<MemberHealthRecord | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isUploadOpen, setIsUploadOpen] = useState(false)

  // Fetch Health Records from API
  const fetchRecords = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)

    try {
      const recordsRes = await healthRecordApi.getMyRecords({
        page,
        size: pageSize,
        keyword: searchKeyword,
        filter: statusFilter,
      })
      const pageData = recordsRes.data

      if (pageData && pageData.content) {
        setRecords(pageData.content)
        setTotalPages(pageData.totalPages || 1)
        setTotalElements(pageData.totalElements || 0)
      } else {
        setRecords([])
        setTotalPages(1)
        setTotalElements(0)
      }
    } catch (err) {
      console.error("Failed to load member health records:", err)
      setRecords([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [page, pageSize, searchKeyword, statusFilter])

  useEffect(() => {
    fetchRecords()
  }, [fetchRecords])

  // Auto-poll mỗi 5 giây khi có bản ghi đang PROCESSING để tự cập nhật kết quả
  useEffect(() => {
    const hasProcessing = records.some(
      (r) => r.status === "PROCESSING" || r.status === "PENDING_UPLOAD"
    )
    if (!hasProcessing) return
    const timer = setInterval(() => {
      fetchRecords(true)
    }, 5000)
    return () => clearInterval(timer)
  }, [records, fetchRecords])

  const filteredRecords = records

  const handleOpenDetail = (record: MemberHealthRecord) => {
    setSelectedRecord(record)
    setIsDetailOpen(true)
  }

  return (
    <Page>
      <PageHeader
        title={t("afibHistory.title")}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchRecords(true)}
              disabled={loading || refreshing}
              className="h-10 rounded-xl bg-white border-0 shadow-xs text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-primary" : ""}`} />
              <span>{t("afibHistory.refresh")}</span>
            </Button>

            <Button
              onClick={() => setIsUploadOpen(true)}
              className="h-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs px-4 shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t("afibHistory.uploadNew")}</span>
            </Button>
          </>
        }
      />

      <PageBody>
        <LifestyleStripBanner
          art="seniorsMorning"
          tone="lavender"
          eyebrow={t("common:lifestyle.banners.afibHistory.eyebrow")}
          title={t("common:lifestyle.banners.afibHistory.title")}
          description={t("common:lifestyle.banners.afibHistory.description")}
        />

        {/* Filters, View Mode Toggle & Badge Legend */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary/70" />
                <Input
                  type="search"
                  value={searchKeyword}
                  onChange={(e) => {
                    setSearchKeyword(e.target.value)
                    setPage(1)
                  }}
                  placeholder={t("afibHistory.searchPlaceholder")}
                  className="w-full pl-9 bg-white border-0 rounded-xl shadow-xs h-10 text-xs font-medium"
                />
              </div>
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  setStatusFilter(value)
                  setPage(1)
                }}
              >
                <SelectTrigger className="w-[200px] bg-white border-0 rounded-xl shadow-xs h-10 text-xs font-medium">
                  <SelectValue placeholder={t("afibHistory.filter.placeholder")} />
                </SelectTrigger>
                <SelectContent className="rounded-xl text-xs">
                  <SelectItem value="all">{t("afibHistory.filter.all")}</SelectItem>
                  <SelectItem value="normal">{t("afibHistory.filter.normal")}</SelectItem>
                  <SelectItem value="warning">{t("afibHistory.filter.warning")}</SelectItem>
                  <SelectItem value="processing">{t("afibHistory.filter.processing")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* View Mode Switcher (Table vs Card) */}
            <div className="flex items-center gap-1 p-1 bg-white border border-border rounded-xl shadow-xs self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                title={t("afibHistory.view.tableTitle")}
                className={`p-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold px-3 ${
                  viewMode === "table"
                    ? "bg-slate-100 text-primary shadow-2xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutList className="w-4 h-4" />
                <span>{t("afibHistory.view.table")}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                title={t("afibHistory.view.cardTitle")}
                className={`p-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold px-3 ${
                  viewMode === "card"
                    ? "bg-slate-100 text-primary shadow-2xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>{t("afibHistory.view.card")}</span>
              </button>
            </div>
          </div>

          {/* Badge Legend */}
          <div className="flex flex-wrap items-center gap-2.5 p-3 px-4 rounded-2xl bg-white border border-border shadow-xs text-xs text-muted-foreground">
            <span className="font-semibold text-foreground shrink-0 mr-1">{t("afibHistory.legend")}</span>

            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${PREDICTION_LABEL_CONFIG.NORMAL.badgeClass}`}>
              <span>{PREDICTION_LABEL_CONFIG.NORMAL.label}</span>
              <span className="font-normal opacity-75">(&lt; 30%)</span>
            </span>

            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${PREDICTION_LABEL_CONFIG.UNCERTAIN.badgeClass}`}>
              <span>{PREDICTION_LABEL_CONFIG.UNCERTAIN.label}</span>
              <span className="font-normal opacity-75">(30% - 50%)</span>
            </span>

            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${PREDICTION_LABEL_CONFIG.AFIB_SUSPECTED.badgeClass}`}>
              <span>{PREDICTION_LABEL_CONFIG.AFIB_SUSPECTED.label}</span>
              <span className="font-normal opacity-75">(50% - 70%)</span>
            </span>

            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${PREDICTION_LABEL_CONFIG.AFIB.badgeClass}`}>
              <span>{PREDICTION_LABEL_CONFIG.AFIB.label}</span>
              <span className="font-normal opacity-75">(&ge; 70%)</span>
            </span>
          </div>
        </div>

        {/* Main Display Area (Table or Card View) */}
        <div className="flex-1 w-full flex flex-col justify-start">
          {loading ? (
            viewMode === "table" ? (
              <Card className="rounded-2xl border border-border shadow-xs bg-white overflow-hidden">
                <CardContent className="p-6 space-y-3">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="h-12 bg-slate-100 rounded-xl animate-pulse" />
                  ))}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="h-44 rounded-2xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            )
          ) : filteredRecords.length === 0 ? (
            <IllustratedEmptyState
              art="familyGardening"
              tone="success"
              title={t("afibHistory.empty.title")}
              description={t("afibHistory.empty.description")}
              action={
                <Button
                  onClick={() => setIsUploadOpen(true)}
                  className="h-10 rounded-xl bg-success-600 hover:bg-success-700 text-white font-semibold text-xs px-5 cursor-pointer"
                >
                  {t("afibHistory.empty.uploadFirst")}
                </Button>
              }
              className="flex-1 min-h-[340px]"
            />
          ) : viewMode === "table" ? (
            /* ================= TABLE VIEW ================= */
            <Card className="rounded-2xl border border-border shadow-xs bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground font-semibold bg-slate-50/50">
                        <th className="py-3.5 px-5">{t("afibHistory.table.timeAndFile")}</th>
                        <th className="py-3.5 px-4 text-center">{t("afibHistory.table.avgHeartRate")}</th>
                        <th className="py-3.5 px-4">{t("afibHistory.table.hrv")}</th>
                        <th className="py-3.5 px-4 text-center">{t("afibHistory.table.aiConclusion")}</th>
                        <th className="py-3.5 px-4 text-center">{t("afibHistory.table.afibProbability")}</th>
                        <th className="py-3.5 px-5 text-right">{t("afibHistory.table.actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border font-medium">
                      {filteredRecords.map((record) => {
                        const meta = getPredictionMeta(record.predictionLabel, record.status)
                        const hrMean = record.hrvFeatures?.HR_mean
                          ? Math.round(Number(record.hrvFeatures.HR_mean))
                          : null
                        const sdnn = record.hrvFeatures?.SDNN ? formatHrvNumber(record.hrvFeatures.SDNN, 1) : null
                        const rmssd = record.hrvFeatures?.RMSSD ? formatHrvNumber(record.hrvFeatures.RMSSD, 1) : null
                        const confidencePct = record.confidence !== null && record.confidence !== undefined
                          ? (record.confidence * 100).toFixed(1)
                          : null

                        return (
                          <tr
                            key={record.id}
                            onClick={() => handleOpenDetail(record)}
                            className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                          >
                            {/* Col 1: Time & File */}
                            <td className="py-3.5 px-5">
                              <div className="font-semibold text-foreground group-hover:text-primary transition-colors text-sm">
                                {formatRecordDate(record.createdAt)}
                              </div>
                              <span className="text-[11px] text-muted-foreground truncate block max-w-[220px] mt-0.5">
                                {record.fileName}
                              </span>
                            </td>

                            {/* Col 2: Heart Rate */}
                            <td className="py-3.5 px-4 text-center">
                              <div className="font-bold text-foreground text-sm">
                                {hrMean ? `${hrMean} ` : "-- "}
                                <span className="text-xs font-normal text-muted-foreground">BPM</span>
                              </div>
                            </td>

                            {/* Col 3: HRV SDNN / RMSSD */}
                            <td className="py-3.5 px-4">
                              <span className="text-xs text-foreground font-semibold block">
                                SDNN: {sdnn ? `${sdnn} ms` : "--"}
                              </span>
                              <span className="text-[11px] text-muted-foreground block mt-0.5">
                                RMSSD: {rmssd ? `${rmssd} ms` : "--"}
                              </span>
                            </td>

                            {/* Col 4: AI Conclusion Badge */}
                            <td className="py-3.5 px-4 text-center">
                              <span className={`inline-flex items-center justify-center w-32 py-1 rounded-full text-xs font-bold border shadow-2xs ${meta.badgeClass}`}>
                                {meta.badgeText}
                              </span>
                            </td>

                            {/* Col 5: AFib Probability */}
                            <td className="py-3.5 px-4 text-center">
                              <div className="font-bold text-foreground text-sm">
                                {confidencePct !== null ? `${confidencePct}%` : "--"}
                              </div>
                            </td>

                            {/* Col 6: Actions */}
                            <td className="py-3.5 px-5 text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleOpenDetail(record)
                                }}
                                className="h-8 px-3 rounded-xl bg-white border border-border text-foreground hover:bg-slate-50 text-xs font-semibold gap-1.5 cursor-pointer shadow-2xs"
                              >
                                <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                                <span>{t("afibHistory.viewDetails")}</span>
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ) : (
            /* ================= CARD VIEW ================= */
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredRecords.map((record) => {
                const meta = getPredictionMeta(record.predictionLabel, record.status)
                const hrMean = record.hrvFeatures?.HR_mean
                  ? Math.round(Number(record.hrvFeatures.HR_mean))
                  : null
                const confidencePct = record.confidence !== null && record.confidence !== undefined
                  ? (record.confidence * 100).toFixed(1)
                  : null

                return (
                  <Card
                    key={record.id}
                    onClick={() => handleOpenDetail(record)}
                    className="rounded-2xl border border-border shadow-xs bg-white overflow-hidden hover:shadow-md transition cursor-pointer group"
                  >
                    <div className={`h-1.5 w-full ${meta.topBarClass}`} />
                    <CardHeader className="pb-3 pt-4 px-5">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                          {formatRecordDate(record.createdAt)}
                        </CardTitle>
                        <span className={`inline-flex items-center justify-center w-32 py-1 rounded-full text-xs font-bold border shadow-2xs ${meta.badgeClass}`}>
                          {meta.badgeText}
                        </span>
                      </div>
                      <CardDescription className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                        <HeartPulse className="h-4 w-4 text-danger-500 shrink-0" />
                        <span>{t("afibHistory.card.heartRate", { value: hrMean ? `${hrMean} BPM` : "-- BPM" })}</span>
                        <span>•</span>
                        <span className="truncate max-w-[120px]">{record.fileName}</span>
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-5 pb-5 pt-0">
                      <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-border">
                        <div className="space-y-0.5 min-w-0">
                          <p className={`font-semibold text-sm truncate ${meta.statusTextClass}`}>
                            {meta.label}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {confidencePct !== null ? t("afibHistory.card.afibProbability", { value: confidencePct }) : t("afibHistory.card.file", { name: record.fileName })}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 rounded-xl text-muted-foreground hover:text-foreground shrink-0"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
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

        <UploadMeasurementModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onSuccess={() => {
            setPage(1)
            fetchRecords()
          }}
        />
      </PageBody>

      {totalPages > 0 && totalElements > 0 && (
        <PageFooter>
          <PaginationControl
            currentPage={page}
            totalPages={totalPages}
            totalElements={totalElements}
            pageSize={pageSize}
            isLoading={loading}
            pageSizeOptions={[10, 15, 20, 30, 50]}
            onPageChange={(newPage) => setPage(newPage)}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize)
              setPage(1)
            }}
          />
        </PageFooter>
      )}
    </Page>
  )
}
