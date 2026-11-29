import { useState, useEffect, useCallback } from "react"
import { useTranslation } from "react-i18next"
import { Plus } from "lucide-react"

import { Page, PageBody, PageFooter, PageHeader } from "@/components/layout/page"
import { LifestyleStripBanner } from "@/components/illustrations/lifestyle"
import { Button } from "@/components/ui/button"
import { HealthRecordsTable } from "@/pages/app/management/health-records/components/HealthRecordsTable"
import { HealthRecordsFilters } from "@/pages/app/management/health-records/components/HealthRecordsFilters"
import { HealthRecordDetailDialog } from "@/pages/app/management/health-records/components/HealthRecordDetailDialog"
import { HealthRecordCreateDialog } from "@/pages/app/management/health-records/components/HealthRecordCreateDialog"
import { SystemStatisticsChart } from "@/pages/app/management/health-records/components/SystemStatisticsChart"
import { AiClinicalAgreementCard } from "@/pages/app/management/health-records/components/AiClinicalAgreementCard"
import { adminHealthRecordApi } from "@/services"
import type { HealthRecord, GetHealthRecordsParams, PaginatedResponse, HealthRecordStatus, PredictionLabel } from "@/types/health-record"

interface RecordFilters {
  keyword?: string
  status?: string
  predictionLabel?: string
}

export default function AdminHealthRecordsPage() {
  const { t } = useTranslation("management")
  const [data, setData] = useState<PaginatedResponse<HealthRecord> | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Filters & Pagination state
  const [page, setPage] = useState(1)
  const [size] = useState(10)
  const [filters, setFilters] = useState<RecordFilters>({})

  // Dialog state
  const [selectedRecordForView, setSelectedRecordForView] = useState<HealthRecord | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  const fetchRecords = useCallback(async () => {
    setIsLoading(true)
    try {
      const params: GetHealthRecordsParams = {
        page,
        size,
        keyword: filters.keyword,
        status: filters.status as HealthRecordStatus,
        predictionLabel: filters.predictionLabel as PredictionLabel,
      }
      const response = await adminHealthRecordApi.getAllHealthRecords(params)
      setData(response.data)
    } catch (error) {
      console.error("Failed to fetch health records:", error)
    } finally {
      setIsLoading(false)
    }
  }, [page, size, filters])

  useEffect(() => {
    void fetchRecords()
  }, [fetchRecords])

  const handleFilterChange = (newFilters: RecordFilters) => {
    setFilters(newFilters)
    setPage(1) // Reset to page 1 on filter change
  }

  return (
    <Page>
      <PageHeader
        title={t("healthRecords.title")}
        description={t("healthRecords.description")}
        actions={
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t("healthRecords.createMock")}
          </Button>
        }
      />

      <PageBody>
        <LifestyleStripBanner
          art="grandparentsGrandkids"
          tone="danger"
          eyebrow={t("common:lifestyle.banners.adminRecords.eyebrow")}
          title={t("common:lifestyle.banners.adminRecords.title")}
          description={t("common:lifestyle.banners.adminRecords.description")}
        />

        <SystemStatisticsChart />

        <AiClinicalAgreementCard onInspectRecord={setSelectedRecordForView} />

        <HealthRecordsFilters onFilterChange={handleFilterChange} />

        <HealthRecordsTable
          records={data?.content || []}
          isLoading={isLoading}
          onView={setSelectedRecordForView}
        />

        <HealthRecordDetailDialog
          record={selectedRecordForView}
          open={!!selectedRecordForView}
          onOpenChange={(open) => !open && setSelectedRecordForView(null)}
        />

        <HealthRecordCreateDialog
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          onSuccess={fetchRecords}
        />
      </PageBody>

      <PageFooter>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            {t("healthRecords.pageInfo", { page: data?.page || 1, totalPages: data?.totalPages || 1 })}
            {data?.totalElements !== undefined && t("healthRecords.totalRecords", { total: data.totalElements })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1 || isLoading}
            >
              {t("healthRecords.previous")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p + 1)}
              disabled={!data?.hasMore || isLoading}
            >
              {t("healthRecords.next")}
            </Button>
          </div>
        </div>
      </PageFooter>
    </Page>
  )
}
