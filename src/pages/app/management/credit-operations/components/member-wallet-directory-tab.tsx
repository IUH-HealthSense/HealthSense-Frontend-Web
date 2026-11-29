import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Wallet,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/stores/auth-store"
import { parseApiError } from "@/lib/errorHandler"
import { creditsApi } from "@/services/credits.service"
import type {
  AdminCreditLedgerEntry,
  AdminMemberCreditSummary,
  AdminMemberWallet,
  CreditOperation,
  CreditSourceType,
  MemberAccountStatus,
} from "@/types/credits"
import { Trans, useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"
import { getMemberAccountStatusMeta } from "./credit-admin-helpers"
import { MemberWalletDetailDialog } from "./member-wallet-detail-dialog"

function applyWalletSnapshot(
  member: AdminMemberCreditSummary,
  updatedWallet: AdminMemberWallet
): AdminMemberCreditSummary {
  return {
    ...member,
    walletInitialized: true,
    balance: updatedWallet.balance,
    reserved: updatedWallet.reserved,
    available: updatedWallet.available,
  }
}

function DirectoryStatusBadge({ status }: { status: MemberAccountStatus }) {
  const { t } = useTranslation("credits")
  const meta = getMemberAccountStatusMeta(status)
  return (
    <Badge variant="outline" className={meta.className}>
      {t(meta.labelKey)}
    </Badge>
  )
}

function WalletDirectoryHeader({
  totalElements,
  keywordInput,
  onKeywordChange,
  statusFilter,
  onStatusFilterChange,
  loadingMembers,
  onRefresh,
}: {
  totalElements: number
  keywordInput: string
  onKeywordChange: (val: string) => void
  statusFilter: string
  onStatusFilterChange: (val: string) => void
  loadingMembers: boolean
  onRefresh: () => void
}) {
  const { t } = useTranslation("credits")

  return (
    <CardHeader className="pb-4 border-b">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle className="text-lg font-bold">{t("admin.wallet.directory.title")}</CardTitle>
            <Badge variant="secondary" className="text-xs font-mono">
              {t("admin.memberSummary.count", { count: totalElements })}
            </Badge>
          </div>
          <CardDescription className="text-xs mt-0.5">
            <Trans t={t} i18nKey="admin.wallet.directory.description" components={{ strong: <strong /> }} />
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={t("admin.memberSummary.searchPlaceholder")}
              value={keywordInput}
              onChange={(e) => onKeywordChange(e.target.value)}
              className="pl-9 h-9 rounded-xl text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
            <Select value={statusFilter} onValueChange={onStatusFilterChange}>
              <SelectTrigger className="w-[145px] h-9 rounded-xl text-xs">
                <SelectValue placeholder={t("admin.memberSummary.statusPlaceholder")} />
              </SelectTrigger>
              <SelectContent className="rounded-xl text-xs">
                <SelectItem value="ALL">{t("filters.allStatuses")}</SelectItem>
                <SelectItem value="ACTIVE">{t("admin.wallet.directory.statusActive")}</SelectItem>
                <SelectItem value="PENDING_VERIFY">{t("admin.accountStatus.pendingVerify")}</SelectItem>
                <SelectItem value="INACTIVE">{t("admin.wallet.directory.statusInactive")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loadingMembers}
            className="rounded-xl h-9 text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMembers ? "animate-spin" : ""}`} />
            {t("shared.refresh")}
          </Button>
        </div>
      </div>
    </CardHeader>
  )
}

function WalletDirectoryRow({
  member,
  isSelected,
  onSelect,
}: {
  member: AdminMemberCreditSummary
  isSelected: boolean
  onSelect: (member: AdminMemberCreditSummary) => void
}) {
  const { t } = useTranslation("credits")

  return (
    <TableRow
      onClick={() => onSelect(member)}
      className={`cursor-pointer transition-colors ${
        isSelected
          ? "bg-primary/5 hover:bg-primary/10 border-l-4 border-l-primary"
          : "hover:bg-muted/20"
      }`}
    >
      <TableCell>
        <div className="flex items-center gap-2.5">
          <Avatar className="h-8 w-8 shrink-0">
            {member.avatarUrl && <AvatarImage src={member.avatarUrl} alt={member.displayName} />}
            <AvatarFallback className="bg-primary/10 text-primary font-semibold text-[11px]">
              {member.displayName?.slice(0, 2).toUpperCase() || "MB"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="font-semibold text-sm text-foreground truncate max-w-[160px]">
              {member.displayName}
            </div>
            <div className="font-mono text-[11px] text-muted-foreground">#{member.memberId}</div>
          </div>
        </div>
      </TableCell>

      <TableCell>
        <div className="text-xs text-foreground truncate max-w-[180px]">{member.email}</div>
        <div className="text-[11px] text-muted-foreground font-mono">{member.phone || "—"}</div>
      </TableCell>

      <TableCell className="text-center">
        <DirectoryStatusBadge status={member.accountStatus} />
      </TableCell>

      <TableCell className="text-center font-mono font-bold text-xs">
        <span className={member.available > 0 ? "text-success-600" : "text-muted-foreground"}>
          {t("quantity.credits", { count: member.available, value: member.available })}
        </span>
      </TableCell>

      <TableCell className="text-center font-mono text-xs">
        {member.reserved > 0 ? (
          <span className="text-warning-600 font-bold bg-warning-500/10 px-2 py-0.5 rounded-full">
            {member.reserved}
          </span>
        ) : (
          <span className="text-muted-foreground">0</span>
        )}
      </TableCell>

      <TableCell className="text-center font-mono font-bold text-xs text-foreground">
        {member.balance}
      </TableCell>

      <TableCell className="text-center">
        {!member.walletInitialized ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground border">
            {t("admin.wallet.directory.walletNotCreated")}
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-success-500/10 text-success-600 border border-success-500/20">
            {t("admin.wallet.directory.walletInitialized")}
          </span>
        )}
      </TableCell>

      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onSelect(member)}
          className="h-8 px-2.5 text-xs gap-1.5 rounded-lg hover:bg-primary hover:text-primary-foreground transition shadow-3xs"
        >
          <Wallet className="w-3.5 h-3.5" />
          {t("admin.wallet.directory.viewWallet")}
        </Button>
      </TableCell>
    </TableRow>
  )
}

function WalletDirectoryTable({
  members,
  loadingMembers,
  selectedMemberId,
  page,
  totalPages,
  totalElements,
  onSelectMember,
  onPrevPage,
  onNextPage,
}: {
  members: AdminMemberCreditSummary[]
  loadingMembers: boolean
  selectedMemberId?: string
  page: number
  totalPages: number
  totalElements: number
  onSelectMember: (member: AdminMemberCreditSummary) => void
  onPrevPage: () => void
  onNextPage: () => void
}) {
  const { t } = useTranslation("credits")

  return (
    <CardContent className="p-0">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="min-w-[200px] font-semibold text-xs">{t("admin.wallet.directory.columns.member")}</TableHead>
              <TableHead className="min-w-[180px] font-semibold text-xs">{t("admin.wallet.directory.columns.contact")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.wallet.directory.columns.status")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.wallet.directory.columns.available")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.wallet.directory.columns.reserved")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.wallet.directory.columns.balance")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.wallet.directory.columns.walletState")}</TableHead>
              <TableHead className="w-[110px] text-right font-semibold text-xs">{t("admin.wallet.directory.columns.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loadingMembers && members.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-36 text-center text-muted-foreground text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                  {t("admin.memberSummary.loading")}
                </TableCell>
              </TableRow>
            ) : members.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-36 text-center text-muted-foreground text-xs">
                  {t("admin.wallet.directory.empty")}
                </TableCell>
              </TableRow>
            ) : (
              members.map((member) => (
                <WalletDirectoryRow
                  key={member.memberId}
                  member={member}
                  isSelected={selectedMemberId === member.memberId}
                  onSelect={onSelectMember}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t text-xs text-muted-foreground">
          <div>
            <Trans
              t={t}
              i18nKey="admin.wallet.directory.pagination"
              values={{ page, totalPages, total: totalElements }}
              components={{ strong: <span className="font-semibold text-foreground" /> }}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={onPrevPage}
              disabled={page <= 1 || loadingMembers}
              className="h-8 px-2.5 rounded-xl text-xs gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {t("shared.prev")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onNextPage}
              disabled={page >= totalPages || loadingMembers}
              className="h-8 px-2.5 rounded-xl text-xs gap-1"
            >
              {t("shared.next")}
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </CardContent>
  )
}

export function MemberWalletDirectoryTab() {
  const { toast } = useToast()
  const userSession = useAuthStore((state) => state.userSession)
  const actorId = userSession?.userId || "ADMIN"

  const [searchParams] = useSearchParams()
  const urlMemberId = searchParams.get("memberId")

  const [members, setMembers] = useState<AdminMemberCreditSummary[]>([])
  const [loadingMembers, setLoadingMembers] = useState(false)
  const [keywordInput, setKeywordInput] = useState("")
  const [debouncedKeyword, setDebouncedKeyword] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [page, setPage] = useState(1)
  const [pageSize] = useState(10)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  const [selectedMember, setSelectedMember] = useState<AdminMemberCreditSummary | null>(null)
  const [memberWallet, setMemberWallet] = useState<AdminMemberWallet | null>(null)
  const [loadingWalletDetail, setLoadingWalletDetail] = useState(false)
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false)
  const [isAdjustInlineOpen, setIsAdjustInlineOpen] = useState(false)

  const [ledgerEntries, setLedgerEntries] = useState<AdminCreditLedgerEntry[]>([])
  const [ledgerPage, setLedgerPage] = useState(1)
  const [ledgerTotalPages, setLedgerTotalPages] = useState(1)
  const [ledgerTotalElements, setLedgerTotalElements] = useState(0)
  const [loadingLedger, setLoadingLedger] = useState(false)
  const [ledgerOperationFilter, setLedgerOperationFilter] = useState<string>("ALL")
  const [ledgerSourceTypeFilter, setLedgerSourceTypeFilter] = useState<string>("ALL")

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = keywordInput.trim()
      setDebouncedKeyword(trimmed)
      setPage(1)
    }, 400)
    return () => clearTimeout(timer)
  }, [keywordInput])

  const [prevStatusFilter, setPrevStatusFilter] = useState(statusFilter)
  if (statusFilter !== prevStatusFilter) {
    setPrevStatusFilter(statusFilter)
    setPage(1)
  }

  const loadMembers = useCallback(
    async (targetPage = page, silent = false) => {
      if (!silent) setLoadingMembers(true)
      try {
        const res = await creditsApi.adminGetMembers({
          keyword: debouncedKeyword || undefined,
          status: statusFilter !== "ALL" ? (statusFilter as MemberAccountStatus) : undefined,
          page: targetPage,
          size: pageSize,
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
        setLoadingMembers(false)
      }
    },
    [debouncedKeyword, statusFilter, page, pageSize, toast]
  )

  useEffect(() => {
    void loadMembers(page)
  }, [loadMembers, page])

  const loadFreshWallet = useCallback(async (memberId: string) => {
    setLoadingWalletDetail(true)
    try {
      const res = await creditsApi.adminGetWallet(memberId)
      if (res.data) setMemberWallet(res.data)
    } catch {
      // Wallet snapshot from directory is already present as fallback
    } finally {
      setLoadingWalletDetail(false)
    }
  }, [])

  const loadLedger = useCallback(
    async (memberId: string, targetPage = 1) => {
      setLoadingLedger(true)
      try {
        const res = await creditsApi.adminGetLedger(memberId, {
          page: targetPage,
          size: 5,
          operation:
            ledgerOperationFilter !== "ALL"
              ? (ledgerOperationFilter as CreditOperation)
              : undefined,
          sourceType:
            ledgerSourceTypeFilter !== "ALL"
              ? (ledgerSourceTypeFilter as CreditSourceType)
              : undefined,
        })
        setLedgerEntries(res.data.content || [])
        setLedgerPage(res.data.page || targetPage)
        setLedgerTotalPages(res.data.totalPages || 1)
        setLedgerTotalElements(res.data.totalElements || 0)
      } catch (err) {
        const parsed = parseApiError(err)
        toast({
          variant: "destructive",
          title: i18n.t("credits:admin.wallet.toast.ledgerErrorTitle"),
          description:
            parsed.userMessage ||
            i18n.t("credits:admin.wallet.toast.ledgerErrorDescription", { memberId }),
        })
      } finally {
        setLoadingLedger(false)
      }
    },
    [ledgerOperationFilter, ledgerSourceTypeFilter, toast]
  )

  const handleOpenWalletDetail = useCallback(
    (member: AdminMemberCreditSummary) => {
      setSelectedMember(member)
      setIsDetailDialogOpen(true)
      setIsAdjustInlineOpen(false)
      setMemberWallet({
        balance: member.balance,
        reserved: member.reserved,
        available: member.available,
        updatedAt: member.walletUpdatedAt ?? undefined,
      })
      setLedgerPage(1)
      void loadLedger(member.memberId, 1)
      void loadFreshWallet(member.memberId)
    },
    [loadFreshWallet, loadLedger]
  )

  const initialUrlMemberIdHandled = useRef(false)
  useEffect(() => {
    if (!urlMemberId || initialUrlMemberIdHandled.current || members.length === 0) return
    initialUrlMemberIdHandled.current = true
    const found = members.find((m) => m.memberId === urlMemberId)
    if (found) handleOpenWalletDetail(found)
  }, [urlMemberId, members, handleOpenWalletDetail])

  const handleCloseDetailDialog = (open: boolean) => {
    setIsDetailDialogOpen(open)
    if (!open) setIsAdjustInlineOpen(false)
  }

  const handleWalletAdjusted = (updatedWallet?: AdminMemberWallet) => {
    if (!selectedMember) return
    if (updatedWallet) {
      setMemberWallet(updatedWallet)
      setSelectedMember((prev) => (prev ? applyWalletSnapshot(prev, updatedWallet) : null))
      setMembers((prevList) =>
        prevList.map((m) =>
          m.memberId === selectedMember.memberId ? applyWalletSnapshot(m, updatedWallet) : m
        )
      )
    }
    setIsAdjustInlineOpen(false)
    void loadMembers(page, true)
    void loadLedger(selectedMember.memberId, 1)
  }

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border shadow-xs">
        <WalletDirectoryHeader
          totalElements={totalElements}
          keywordInput={keywordInput}
          onKeywordChange={setKeywordInput}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          loadingMembers={loadingMembers}
          onRefresh={() => void loadMembers(page)}
        />
        <WalletDirectoryTable
          members={members}
          loadingMembers={loadingMembers}
          selectedMemberId={selectedMember?.memberId}
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onSelectMember={handleOpenWalletDetail}
          onPrevPage={() => setPage((p) => Math.max(1, p - 1))}
          onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
        />
      </Card>

      <MemberWalletDetailDialog
        open={isDetailDialogOpen}
        onOpenChange={handleCloseDetailDialog}
        member={selectedMember}
        wallet={memberWallet}
        loadingWallet={loadingWalletDetail}
        actorId={String(actorId)}
        isAdjustInlineOpen={isAdjustInlineOpen}
        onToggleAdjustInline={() => setIsAdjustInlineOpen((prev) => !prev)}
        onCloseAdjustInline={() => setIsAdjustInlineOpen(false)}
        ledgerEntries={ledgerEntries}
        ledgerPage={ledgerPage}
        ledgerTotalPages={ledgerTotalPages}
        ledgerTotalElements={ledgerTotalElements}
        loadingLedger={loadingLedger}
        ledgerOperationFilter={ledgerOperationFilter}
        ledgerSourceTypeFilter={ledgerSourceTypeFilter}
        onLedgerOperationFilterChange={setLedgerOperationFilter}
        onLedgerSourceTypeFilterChange={setLedgerSourceTypeFilter}
        onLoadLedgerPage={(mId, targetPage) => void loadLedger(mId, targetPage)}
        onWalletAdjusted={handleWalletAdjusted}
      />
    </div>
  )
}
