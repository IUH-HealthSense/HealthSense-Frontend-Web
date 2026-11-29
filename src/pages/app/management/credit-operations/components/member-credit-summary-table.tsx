import { useCallback, useEffect, useState } from "react"
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Info,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"
import { parseApiError } from "@/lib/errorHandler"
import { creditsApi } from "@/services/credits.service"
import { formatCreditQuantity, formatVnd } from "@/constants/credits"
import type { AdminMemberCreditSummary, MemberAccountStatus } from "@/types/credits"
import { MemberTransactionsDialog } from "./member-transactions-dialog"
import { Trans, useTranslation } from "react-i18next"
import i18n, { currentIntlLocale } from "@/lib/i18n"
import { buildPaginationItems, getMemberAccountStatusMeta } from "./credit-admin-helpers"

interface MemberCreditSummaryTableProps {
  onSelectMemberForOrders?: (memberId: string) => void
  activeMemberId?: string
}

const SUMMARY_PAGE_SIZES = [5, 10, 20, 50] as const

function AccountStatusBadge({ status }: { status: MemberAccountStatus }) {
  const { t } = useTranslation("credits")
  const meta = getMemberAccountStatusMeta(status)

  return (
    <Badge variant="outline" className={meta.className}>
      {t(meta.labelKey)}
    </Badge>
  )
}

function MemberSummaryHeader({
  totalElements,
  keywordInput,
  onKeywordChange,
  statusFilter,
  onStatusFilterChange,
  loading,
  onRefresh,
}: {
  totalElements: number
  keywordInput: string
  onKeywordChange: (val: string) => void
  statusFilter: string
  onStatusFilterChange: (val: string) => void
  loading: boolean
  onRefresh: () => void
}) {
  const { t } = useTranslation("credits")

  return (
    <CardHeader className="pb-4 border-b">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-bold flex items-center gap-1.5">
              <Users className="w-4 h-4 text-primary" />
              {t("admin.memberSummary.title")}
            </CardTitle>
            <Badge variant="secondary" className="text-xs font-mono">
              {t("admin.memberSummary.count", { count: totalElements })}
            </Badge>
          </div>
          <CardDescription className="text-xs mt-0.5 flex items-center gap-1.5 text-muted-foreground">
            <span>{t("admin.memberSummary.description")}</span>
            <span className="inline-flex items-center gap-1 font-semibold text-primary/90 bg-primary/10 px-1.5 py-0.5 rounded text-[10px]">
              <Info className="w-3 h-3" />
              {t("admin.memberSummary.lifetimeBadge")}
            </span>
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder={t("admin.memberSummary.searchPlaceholder")}
              value={keywordInput}
              onChange={(e) => onKeywordChange(e.target.value)}
              className="pl-8 h-8 rounded-xl text-xs"
            />
          </div>

          <div className="flex items-center gap-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <Select value={statusFilter} onValueChange={onStatusFilterChange}>
              <SelectTrigger className="w-[140px] h-8 rounded-xl text-xs">
                <SelectValue placeholder={t("admin.memberSummary.statusPlaceholder")} />
              </SelectTrigger>
              <SelectContent className="rounded-xl text-xs">
                <SelectItem value="ALL">{t("filters.allStatuses")}</SelectItem>
                <SelectItem value="ACTIVE">{t("admin.accountStatus.active")}</SelectItem>
                <SelectItem value="PENDING_VERIFY">{t("admin.accountStatus.pendingVerify")}</SelectItem>
                <SelectItem value="INACTIVE">{t("admin.accountStatus.inactive")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            className="h-8 rounded-xl text-xs px-2.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>
    </CardHeader>
  )
}

function MemberSummaryRow({
  member,
  isActive,
  onOpenTransactions,
}: {
  member: AdminMemberCreditSummary
  isActive: boolean
  onOpenTransactions: (member: AdminMemberCreditSummary) => void
}) {
  const { t } = useTranslation("credits")

  return (
    <TableRow
      className={`hover:bg-muted/20 transition-colors ${
        isActive ? "bg-primary/5 border-l-4 border-l-primary" : ""
      }`}
    >
      <TableCell>
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8 shrink-0">
            {member.avatarUrl && (
              <AvatarImage src={member.avatarUrl} alt={member.displayName} />
            )}
            <AvatarFallback className="bg-primary/10 text-primary font-semibold text-[11px]">
              {member.displayName?.slice(0, 2).toUpperCase() || "MB"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="font-semibold text-xs text-foreground truncate max-w-[150px]">
              {member.displayName}
            </div>
            <div className="font-mono text-[11px] text-muted-foreground">
              #{member.memberId}
            </div>
          </div>
        </div>
      </TableCell>

      <TableCell>
        <div className="text-xs text-foreground truncate max-w-[170px]">{member.email}</div>
        <div className="text-[11px] text-muted-foreground font-mono">{member.phone || "—"}</div>
      </TableCell>

      <TableCell className="text-center">
        <AccountStatusBadge status={member.accountStatus} />
      </TableCell>

      <TableCell className="text-center font-mono font-bold text-xs">
        <span className={member.available > 0 ? "text-success-600" : "text-muted-foreground"}>
          {t("quantity.credits", { count: member.available, value: member.available })}
        </span>
      </TableCell>

      <TableCell className="text-right font-mono font-bold text-xs whitespace-nowrap text-success-600">
        {formatVnd(member.totalPaidVnd || 0)}
      </TableCell>

      <TableCell className="text-center font-mono font-bold text-xs whitespace-nowrap text-primary">
        +{formatCreditQuantity(member.totalPurchasedCredits || 0)}
      </TableCell>

      <TableCell className="text-center font-mono font-semibold text-xs">
        {(member.successfulOrderCount || 0).toLocaleString(currentIntlLocale())}
      </TableCell>

      <TableCell className="text-right">
        <Button
          variant={isActive ? "default" : "outline"}
          size="sm"
          onClick={() => onOpenTransactions(member)}
          className="h-8 px-2.5 text-xs gap-1.5 rounded-lg shadow-3xs hover:bg-primary hover:text-primary-foreground transition-colors"
          title={t("admin.memberSummary.viewTransactionsTitle")}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>{t("admin.memberSummary.viewTransactions")}</span>
          <ArrowRight className="w-3 h-3 ml-0.5 opacity-70" />
        </Button>
      </TableCell>
    </TableRow>
  )
}

function MemberSummaryPagination({
  page,
  pageSize,
  totalPages,
  totalElements,
  loading,
  onPageChange,
  onPageSizeChange,
}: {
  page: number
  pageSize: number
  totalPages: number
  totalElements: number
  loading: boolean
  onPageChange: (newPage: number) => void
  onPageSizeChange: (newSize: number) => void
}) {
  const { t } = useTranslation("credits")
  const pageItems = buildPaginationItems(page, totalPages)

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs">{t("admin.pagination.show")}</span>
        <Select
          value={String(pageSize)}
          onValueChange={(val) => onPageSizeChange(Number(val))}
        >
          <SelectTrigger className="w-[110px] h-8 rounded-xl text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="rounded-xl text-xs">
            {SUMMARY_PAGE_SIZES.map((sizeOpt) => (
              <SelectItem key={sizeOpt} value={String(sizeOpt)}>
                {t("admin.pagination.perPage", { count: sizeOpt })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-muted-foreground">
          {t("admin.memberSummary.range", {
            from: (page - 1) * pageSize + 1,
            to: Math.min(page * pageSize, totalElements),
            total: totalElements,
          })}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-xs mr-1 hidden md:inline">
          <Trans
            t={t}
            i18nKey="admin.pagination.pageOf"
            values={{ page, totalPages: Math.max(1, totalPages) }}
            components={{ strong: <strong className="text-foreground font-semibold" /> }}
          />
        </span>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1 || loading}
          className="h-8 px-2.5 rounded-xl text-xs gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>{t("shared.prev")}</span>
        </Button>

        <div className="flex items-center gap-1">
          {pageItems.map((item) =>
            item.value === "..." ? (
              <span key={item.key} className="px-1.5 text-muted-foreground">
                ...
              </span>
            ) : (
              <Button
                key={item.key}
                variant={item.value === page ? "default" : "outline"}
                size="sm"
                onClick={() => onPageChange(item.value as number)}
                disabled={loading}
                className={`h-8 w-8 p-0 rounded-xl text-xs font-mono ${
                  item.value === page ? "pointer-events-none" : ""
                }`}
              >
                {item.value}
              </Button>
            )
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages || loading}
          className="h-8 px-2.5 rounded-xl text-xs gap-1"
        >
          <span>{t("shared.next")}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

export function MemberCreditSummaryTable({
  onSelectMemberForOrders: _onSelectMemberForOrders,
  activeMemberId,
}: MemberCreditSummaryTableProps) {
  const { t } = useTranslation("credits")
  const { toast } = useToast()

  const [members, setMembers] = useState<AdminMemberCreditSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [keywordInput, setKeywordInput] = useState("")
  const [debouncedKeyword, setDebouncedKeyword] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState<number>(5)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  const [selectedMemberForModal, setSelectedMemberForModal] = useState<AdminMemberCreditSummary | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const handleOpenTransactionsModal = (member: AdminMemberCreditSummary) => {
    setSelectedMemberForModal(member)
    setIsModalOpen(true)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = keywordInput.trim()
      setDebouncedKeyword(trimmed)
      setPage(1)
    }, 400)
    return () => clearTimeout(timer)
  }, [keywordInput])

  const [prevFilterKey, setPrevFilterKey] = useState(`${statusFilter}-${pageSize}`)
  const currentFilterKey = `${statusFilter}-${pageSize}`
  if (currentFilterKey !== prevFilterKey) {
    setPrevFilterKey(currentFilterKey)
    setPage(1)
  }

  const loadMembers = useCallback(
    async (targetPage: number, targetSize: number) => {
      setLoading(true)
      try {
        const res = await creditsApi.adminGetMembers({
          keyword: debouncedKeyword || undefined,
          status: statusFilter !== "ALL" ? (statusFilter as MemberAccountStatus) : undefined,
          page: targetPage,
          size: targetSize,
        })
        const data = res.data
        setMembers(data.content || [])
        setTotalPages(data.totalPages || 1)
        setTotalElements(data.totalElements || 0)
      } catch (err) {
        const parsed = parseApiError(err)
        toast({
          variant: "destructive",
          title: i18n.t("credits:admin.memberSummary.errors.loadTitle"),
          description: parsed.userMessage || i18n.t("credits:admin.memberSummary.errors.load"),
        })
      } finally {
        setLoading(false)
      }
    },
    [debouncedKeyword, statusFilter, toast]
  )

  useEffect(() => {
    void loadMembers(page, pageSize)
  }, [loadMembers, page, pageSize])

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === page) return
    setPage(newPage)
  }

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize)
    setPage(1)
  }

  return (
    <Card className="rounded-2xl border shadow-xs">
      <MemberSummaryHeader
        totalElements={totalElements}
        keywordInput={keywordInput}
        onKeywordChange={setKeywordInput}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        loading={loading}
        onRefresh={() => void loadMembers(page, pageSize)}
      />

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="text-xs font-semibold">{t("admin.memberSummary.columns.member")}</TableHead>
                <TableHead className="text-xs font-semibold">{t("admin.memberSummary.columns.contact")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{t("admin.memberSummary.columns.status")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{t("admin.memberSummary.columns.available")}</TableHead>
                <TableHead className="text-xs font-semibold text-right">
                  {t("admin.memberSummary.columns.totalPaid")}
                  <span className="block text-[10px] text-muted-foreground font-normal">{t("admin.memberSummary.columns.lifetime")}</span>
                </TableHead>
                <TableHead className="text-xs font-semibold text-center">
                  {t("admin.memberSummary.columns.totalPurchased")}
                  <span className="block text-[10px] text-muted-foreground font-normal">{t("admin.memberSummary.columns.lifetime")}</span>
                </TableHead>
                <TableHead className="text-xs font-semibold text-center">
                  {t("admin.memberSummary.columns.successfulOrders")}
                  <span className="block text-[10px] text-muted-foreground font-normal">{t("admin.memberSummary.columns.lifetime")}</span>
                </TableHead>
                <TableHead className="text-xs font-semibold text-right">{t("admin.memberSummary.columns.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && members.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-36 text-center text-xs text-muted-foreground">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                    {t("admin.memberSummary.loading")}
                  </TableCell>
                </TableRow>
              ) : members.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-36 text-center text-xs text-muted-foreground">
                    {t("admin.memberSummary.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                members.map((member) => (
                  <MemberSummaryRow
                    key={member.memberId}
                    member={member}
                    isActive={activeMemberId === member.memberId}
                    onOpenTransactions={handleOpenTransactionsModal}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {totalElements > 0 && (
          <MemberSummaryPagination
            page={page}
            pageSize={pageSize}
            totalPages={totalPages}
            totalElements={totalElements}
            loading={loading}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        )}
      </CardContent>

      <MemberTransactionsDialog
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        member={selectedMemberForModal}
      />
    </Card>
  )
}
