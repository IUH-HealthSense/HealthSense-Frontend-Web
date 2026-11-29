import { History, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatRecordDate } from "@/lib/formatters"
import {
  getCreditOperationConfig,
  getCreditSourceTypeConfig,
} from "@/constants/credits"
import type { PageResponse } from "@/types/base"
import type { CreditLedgerEntry } from "@/types/credits"
import { Trans, useTranslation } from "react-i18next"
import {
  CreditTableEmptyCard,
  CreditTableErrorCard,
  CreditTableSkeleton,
} from "./credit-table-states"

interface CreditLedgerTableProps {
  ledgerData: PageResponse<CreditLedgerEntry> | null
  loading: boolean
  error: string | null
  page: number
  onPageChange: (newPage: number) => void
  onViewOrderDetail: (orderId: string) => void
  onRetry: () => void
}

const LEDGER_COLUMNS = [
  { key: "time", className: "w-[170px] text-xs font-semibold" },
  { key: "operation", className: "text-xs font-semibold" },
  { key: "available", className: "text-xs font-semibold" },
  { key: "total", className: "text-xs font-semibold" },
  { key: "balanceAfter", className: "text-xs font-semibold" },
  { key: "source", className: "text-right text-xs font-semibold" },
] as const

function getDeltaToneClass(delta: number): string {
  if (delta > 0) return "text-success-600"
  if (delta < 0) return "text-danger-600"
  return "text-muted-foreground"
}

function formatSignedDelta(value: number): string | number {
  return value > 0 ? `+${value}` : value
}

function LedgerEntryRow({
  entry,
  onViewOrderDetail,
}: {
  entry: CreditLedgerEntry
  onViewOrderDetail: (orderId: string) => void
}) {
  const { t } = useTranslation("credits")
  const opCfg = getCreditOperationConfig(entry.operation)
  const sourceCfg = getCreditSourceTypeConfig(entry.sourceType)
  const deltaAvailable = entry.deltaBalance - entry.deltaReserved
  const availableAfter = entry.balanceAfter - entry.reservedAfter

  return (
    <TableRow className="hover:bg-muted/30">
      <TableCell className="text-xs text-muted-foreground">
        {formatRecordDate(entry.createdAt)}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={`text-[11px] font-medium ${opCfg.className}`}>
          {opCfg.label}
        </Badge>
      </TableCell>
      <TableCell>
        <span className={`text-xs font-bold ${getDeltaToneClass(deltaAvailable)}`}>
          {t("ledgerTable.deltaCredits", {
            count: Math.abs(deltaAvailable),
            value: formatSignedDelta(deltaAvailable),
          })}
        </span>
      </TableCell>
      <TableCell className="text-xs font-medium text-foreground">
        {formatSignedDelta(entry.deltaBalance)}
      </TableCell>
      <TableCell>
        <span className="text-xs font-bold text-success-600">
          {t("ledgerTable.availableAfter", { value: availableAfter })}
        </span>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex flex-col items-end gap-1">
          <span className="text-[11px] text-muted-foreground font-medium">
            {sourceCfg.label}
          </span>
          {sourceCfg.isOrder && entry.sourceId ? (
            <button
              type="button"
              onClick={() => onViewOrderDetail(entry.sourceId)}
              className="inline-flex items-center gap-1 text-xs font-mono text-primary hover:underline hover:text-primary/80 transition-colors cursor-pointer"
              title={t("ledgerTable.viewOrderTitle")}
            >
              <span>#{entry.sourceId}</span>
              <ExternalLink className="h-3 w-3" />
            </button>
          ) : (
            <span className="text-[10px] font-mono text-muted-foreground/70">
              #{entry.sourceId}
            </span>
          )}
        </div>
      </TableCell>
    </TableRow>
  )
}

function LedgerPaginationBar({
  page,
  totalPages,
  totalElements,
  loading,
  onPageChange,
}: {
  page: number
  totalPages: number
  totalElements: number
  loading: boolean
  onPageChange: (newPage: number) => void
}) {
  const { t } = useTranslation("credits")
  if (totalPages <= 1) return null

  return (
    <div className="flex items-center justify-between px-2 pt-1 text-xs text-muted-foreground">
      <div>
        <Trans
          t={t}
          i18nKey="ledgerTable.pagination"
          values={{ page, totalPages, total: totalElements }}
          components={{ strong: <span className="font-semibold text-foreground" /> }}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1 || loading}
          className="h-8 px-2.5 gap-1 text-xs"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> {t("shared.prev")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages || loading}
          className="h-8 px-2.5 gap-1 text-xs"
        >
          {t("shared.next")} <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}

export function CreditLedgerTable({
  ledgerData,
  loading,
  error,
  page,
  onPageChange,
  onViewOrderDetail,
  onRetry,
}: CreditLedgerTableProps) {
  const { t } = useTranslation("credits")

  if (loading && !ledgerData) {
    return <CreditTableSkeleton />
  }

  if (error && !ledgerData) {
    return (
      <CreditTableErrorCard
        title={t("ledgerTable.loadError")}
        error={error}
        retryLabel={t("shared.retry")}
        onRetry={onRetry}
      />
    )
  }

  const content = ledgerData?.content ?? []
  const totalPages = ledgerData?.totalPages ?? 0
  const totalElements = ledgerData?.totalElements ?? 0

  if (content.length === 0) {
    return (
      <CreditTableEmptyCard
        icon={<History className="h-12 w-12 text-muted-foreground/40 mx-auto" />}
        title={t("ledgerTable.emptyTitle")}
        description={t("ledgerTable.emptyDescription")}
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              {LEDGER_COLUMNS.map((col) => (
                <TableHead key={col.key} className={col.className}>
                  {t(`ledgerTable.columns.${col.key}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {content.map((entry) => (
              <LedgerEntryRow key={entry.id} entry={entry} onViewOrderDetail={onViewOrderDetail} />
            ))}
          </TableBody>
        </Table>
      </div>

      <LedgerPaginationBar
        page={page}
        totalPages={totalPages}
        totalElements={totalElements}
        loading={loading}
        onPageChange={onPageChange}
      />
    </div>
  )
}
