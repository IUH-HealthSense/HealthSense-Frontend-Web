import { useRef, useState } from "react"
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Coins,
  PlusCircle,
  RefreshCw,
  X,
} from "lucide-react"
import { Trans, useTranslation } from "react-i18next"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  CREDIT_OPERATION_CONFIG,
  CREDIT_SOURCE_TYPE_CONFIG,
  generateCreditIdempotencyKey,
} from "@/constants/credits"
import { useToast } from "@/hooks/use-toast"
import { parseApiError } from "@/lib/errorHandler"
import { creditsApi } from "@/services/credits.service"
import type {
  AdminCreditLedgerEntry,
  AdminMemberCreditSummary,
  AdminMemberWallet,
  MemberAccountStatus,
} from "@/types/credits"
import { formatAdminCreditDate, getMemberAccountStatusMeta } from "./credit-admin-helpers"

interface MemberWalletDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: AdminMemberCreditSummary | null
  wallet: AdminMemberWallet | null
  loadingWallet: boolean
  actorId: string
  isAdjustInlineOpen: boolean
  onToggleAdjustInline: () => void
  onCloseAdjustInline: () => void
  ledgerEntries: AdminCreditLedgerEntry[]
  ledgerPage: number
  ledgerTotalPages: number
  ledgerTotalElements: number
  loadingLedger: boolean
  ledgerOperationFilter: string
  ledgerSourceTypeFilter: string
  onLedgerOperationFilterChange: (val: string) => void
  onLedgerSourceTypeFilterChange: (val: string) => void
  onLoadLedgerPage: (memberId: string, page: number) => void
  onWalletAdjusted: (updatedWallet?: AdminMemberWallet) => void
}

function validateAdjustmentInput(
  delta: number,
  reason: string
): { titleKey: string; descriptionKey: string } | null {
  if (delta === 0) {
    return {
      titleKey: "admin.wallet.adjust.invalidDeltaTitle",
      descriptionKey: "admin.wallet.adjust.invalidDeltaDescription",
    }
  }
  const trimmedReason = reason.trim()
  if (!trimmedReason || trimmedReason.length > 500) {
    return {
      titleKey: "admin.wallet.adjust.invalidReasonTitle",
      descriptionKey: "admin.wallet.adjust.invalidReasonDescription",
    }
  }
  return null
}

function WalletAccountStatusBadge({ status }: { status: MemberAccountStatus }) {
  const { t } = useTranslation("credits")
  const meta = getMemberAccountStatusMeta(status)
  return (
    <Badge variant="outline" className={meta.className}>
      {t(meta.labelKey)}
    </Badge>
  )
}

function DeltaIndicatorIcon({ delta }: { delta: number }) {
  if (delta > 0) return <ArrowUpRight className="w-4 h-4 text-success-600" />
  if (delta < 0) return <ArrowDownRight className="w-4 h-4 text-destructive" />
  return <>Δ</>
}

function InlineCreditAdjustmentForm({
  member,
  currentAvailable,
  actorId,
  onClose,
  onSuccess,
}: {
  member: AdminMemberCreditSummary
  currentAvailable: number
  actorId: string
  onClose: () => void
  onSuccess: (updatedWallet?: AdminMemberWallet) => void
}) {
  const { t } = useTranslation("credits")
  const { toast } = useToast()

  const [adjustDelta, setAdjustDelta] = useState<number>(1)
  const [adjustReason, setAdjustReason] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return

    const validationError = validateAdjustmentInput(adjustDelta, adjustReason)
    if (validationError) {
      toast({
        variant: "destructive",
        title: t(validationError.titleKey),
        description: t(validationError.descriptionKey),
      })
      return
    }

    if (adjustDelta < 0 && Math.abs(adjustDelta) > currentAvailable) {
      const confirmed = window.confirm(
        t("admin.wallet.adjust.confirmOverdraw", {
          delta: Math.abs(adjustDelta),
          available: currentAvailable,
        })
      )
      if (!confirmed) return
    }

    submittingRef.current = true
    setSubmitting(true)
    const idempotencyKey = generateCreditIdempotencyKey(
      `ADJUST:${actorId}:${member.memberId}:${adjustDelta}`
    )

    try {
      const res = await creditsApi.adminAdjustCredits(
        member.memberId,
        { delta: Number(adjustDelta), reason: adjustReason.trim() },
        idempotencyKey
      )
      const successKey =
        adjustDelta > 0
          ? "admin.wallet.adjust.successAdded"
          : "admin.wallet.adjust.successSubtracted"
      toast({
        title: t("admin.wallet.adjust.successTitle"),
        description: t(successKey, {
          count: Math.abs(adjustDelta),
          name: member.displayName,
        }),
      })
      onSuccess(res.data.wallet)
    } catch (err) {
      const parsed = parseApiError(err)
      toast({
        variant: "destructive",
        title: t("admin.wallet.adjust.failedTitle"),
        description: parsed.userMessage || t("admin.wallet.adjust.failedDescription"),
      })
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl border border-primary/30 bg-primary/5 space-y-3.5 transition"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-primary font-bold text-sm">
          <PlusCircle className="w-4 h-4" />
          {t("admin.wallet.adjust.formTitle", { memberId: member.memberId })}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="h-7 w-7 p-0 rounded-lg text-muted-foreground"
        >
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="inlineDelta" className="text-xs font-semibold">
            {t("admin.wallet.adjust.deltaLabel")} <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Input
              id="inlineDelta"
              type="number"
              value={adjustDelta}
              onChange={(e) => setAdjustDelta(parseInt(e.target.value, 10) || 0)}
              required
              className="rounded-xl text-xs font-mono pl-8 h-9"
            />
            <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-bold pointer-events-none">
              <DeltaIndicatorIcon delta={adjustDelta} />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">{t("admin.wallet.adjust.deltaHint")}</p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="inlineReason" className="text-xs font-semibold">
            {t("admin.wallet.adjust.reasonLabel")} <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="inlineReason"
            placeholder={t("admin.wallet.adjust.reasonPlaceholder")}
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
            required
            rows={2}
            maxLength={500}
            className="rounded-xl resize-none text-xs"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={submitting}
          className="rounded-xl h-8 text-xs"
        >
          {t("admin.packages.cancel")}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={submitting || adjustDelta === 0}
          className="rounded-xl h-8 text-xs gap-1.5 shadow-xs font-semibold"
        >
          {submitting ? t("admin.wallet.adjust.submitting") : t("admin.wallet.adjust.submit")}
        </Button>
      </div>
    </form>
  )
}

function WalletAvailableCreditsCard({
  available,
  loading,
}: {
  available: number
  loading: boolean
}) {
  const { t } = useTranslation("credits")

  return (
    <Card className="rounded-xl border shadow-2xs bg-success-500/5 border-success-500/20">
      <CardHeader className="pb-1.5 p-4 flex flex-row items-center justify-between">
        <div>
          <CardDescription className="text-xs font-semibold text-success-700">
            {t("admin.wallet.detail.availableTitle")}
          </CardDescription>
          <CardTitle className="text-3xl font-extrabold text-success-600 font-mono mt-1">
            {loading ? (
              <RefreshCw className="w-6 h-6 animate-spin text-success-600" />
            ) : (
              t("quantity.credits", { count: available, value: available })
            )}
          </CardTitle>
        </div>
        <div className="p-3 rounded-2xl bg-success-500/10 text-success-600">
          <Coins className="w-6 h-6" />
        </div>
      </CardHeader>
      <CardContent className="pt-0 px-4 pb-3.5 text-xs text-muted-foreground">
        {t("admin.wallet.detail.availableHint")}
      </CardContent>
    </Card>
  )
}

function LedgerDeltaCell({ delta }: { delta: number }) {
  if (delta > 0) return <span className="text-success-600">+{delta}</span>
  if (delta < 0) return <span className="text-destructive">{delta}</span>
  return <span className="text-muted-foreground">0</span>
}

function WalletLedgerRow({ entry }: { entry: AdminCreditLedgerEntry }) {
  const { t } = useTranslation("credits")
  const opConfig = CREDIT_OPERATION_CONFIG[entry.operation] || {
    label: entry.operation,
    className: "bg-muted text-muted-foreground",
  }

  return (
    <TableRow className="hover:bg-muted/20">
      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
        {formatAdminCreditDate(entry.createdAt)}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={`text-xs font-medium ${opConfig.className}`}>
          {opConfig.label}
        </Badge>
      </TableCell>
      <TableCell className="text-center font-mono font-bold text-xs">
        <LedgerDeltaCell delta={entry.deltaBalance} />
      </TableCell>
      <TableCell className="text-center font-mono text-xs font-semibold text-foreground">
        {entry.balanceAfter}
      </TableCell>
      <TableCell className="text-xs">
        <div className="font-semibold text-foreground">
          {CREDIT_SOURCE_TYPE_CONFIG[entry.sourceType]?.label || entry.sourceType}
        </div>
        <div className="font-mono text-[11px] text-muted-foreground truncate max-w-[120px]">
          {entry.sourceId}
        </div>
      </TableCell>
      <TableCell className="text-xs">
        {entry.actorId && (
          <div className="text-[11px] text-primary font-medium">
            {t("admin.wallet.ledger.by", { actor: entry.actorId })}
          </div>
        )}
        {entry.reason ? (
          <div className="text-xs text-muted-foreground line-clamp-1">{entry.reason}</div>
        ) : (
          <span className="text-muted-foreground italic text-[11px]">—</span>
        )}
      </TableCell>
    </TableRow>
  )
}

function WalletLedgerFilters({
  operationFilter,
  sourceTypeFilter,
  loading,
  onOperationChange,
  onSourceTypeChange,
  onApply,
}: {
  operationFilter: string
  sourceTypeFilter: string
  loading: boolean
  onOperationChange: (val: string) => void
  onSourceTypeChange: (val: string) => void
  onApply: () => void
}) {
  const { t } = useTranslation("credits")

  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
      <div className="font-bold text-sm text-foreground flex items-center gap-1.5">
        <Coins className="w-4 h-4 text-primary" />
        {t("admin.wallet.ledger.title")}
      </div>

      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
        <Select value={operationFilter} onValueChange={onOperationChange}>
          <SelectTrigger className="w-[140px] h-8 rounded-xl text-xs">
            <SelectValue placeholder={t("admin.wallet.ledger.operationPlaceholder")} />
          </SelectTrigger>
          <SelectContent className="rounded-xl text-xs">
            <SelectItem value="ALL">{t("admin.wallet.ledger.allOperations")}</SelectItem>
            <SelectItem value="PURCHASE">{t("admin.wallet.ledger.operations.purchase")}</SelectItem>
            <SelectItem value="SESSION_CHARGE">{t("admin.wallet.ledger.operations.sessionCharge")}</SelectItem>
            <SelectItem value="RESERVE">{t("admin.wallet.ledger.operations.reserve")}</SelectItem>
            <SelectItem value="CAPTURE">{t("admin.wallet.ledger.operations.capture")}</SelectItem>
            <SelectItem value="RELEASE">{t("admin.wallet.ledger.operations.release")}</SelectItem>
            <SelectItem value="ADJUSTMENT">{t("admin.wallet.ledger.adminAdjustment")}</SelectItem>
            <SelectItem value="SESSION_REFUND">{t("admin.wallet.ledger.operations.sessionRefund")}</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sourceTypeFilter} onValueChange={onSourceTypeChange}>
          <SelectTrigger className="w-[130px] h-8 rounded-xl text-xs">
            <SelectValue placeholder={t("admin.wallet.ledger.sourcePlaceholder")} />
          </SelectTrigger>
          <SelectContent className="rounded-xl text-xs">
            <SelectItem value="ALL">{t("admin.wallet.ledger.allSources")}</SelectItem>
            <SelectItem value="PURCHASE_ORDER">{t("admin.wallet.ledger.sources.order")}</SelectItem>
            <SelectItem value="CONSULTATION_SESSION">{t("admin.wallet.ledger.sources.session")}</SelectItem>
            <SelectItem value="ADMIN_ADJUSTMENT">{t("admin.wallet.ledger.adminAdjustment")}</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          size="sm"
          onClick={onApply}
          disabled={loading}
          className="h-8 rounded-xl text-xs gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("admin.wallet.ledger.filter")}
        </Button>
      </div>
    </div>
  )
}

function WalletLedgerSection({
  memberId,
  entries,
  page,
  totalPages,
  totalElements,
  loading,
  operationFilter,
  sourceTypeFilter,
  onOperationChange,
  onSourceTypeChange,
  onLoadPage,
}: {
  memberId: string
  entries: AdminCreditLedgerEntry[]
  page: number
  totalPages: number
  totalElements: number
  loading: boolean
  operationFilter: string
  sourceTypeFilter: string
  onOperationChange: (val: string) => void
  onSourceTypeChange: (val: string) => void
  onLoadPage: (memberId: string, page: number) => void
}) {
  const { t } = useTranslation("credits")

  return (
    <div className="space-y-2.5">
      <WalletLedgerFilters
        operationFilter={operationFilter}
        sourceTypeFilter={sourceTypeFilter}
        loading={loading}
        onOperationChange={onOperationChange}
        onSourceTypeChange={onSourceTypeChange}
        onApply={() => onLoadPage(memberId, 1)}
      />

      <div className="border rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="text-xs font-semibold">{t("admin.wallet.ledger.columns.time")}</TableHead>
                <TableHead className="text-xs font-semibold">{t("admin.wallet.ledger.columns.operation")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{t("admin.wallet.ledger.columns.delta")}</TableHead>
                <TableHead className="text-xs font-semibold text-center">{t("admin.wallet.ledger.columns.balanceAfter")}</TableHead>
                <TableHead className="text-xs font-semibold">{t("admin.wallet.ledger.columns.source")}</TableHead>
                <TableHead className="text-xs font-semibold">{t("admin.wallet.ledger.columns.actor")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-xs text-muted-foreground">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                    {t("admin.wallet.ledger.loading")}
                  </TableCell>
                </TableRow>
              ) : entries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-xs text-muted-foreground">
                    {t("admin.wallet.ledger.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                entries.map((entry) => <WalletLedgerRow key={entry.id} entry={entry} />)
              )}
            </TableBody>
          </Table>
        </div>

        {entries.length > 0 && (
          <div className="flex items-center justify-between px-3 py-2 border-t text-xs text-muted-foreground">
            <div>
              <Trans
                t={t}
                i18nKey="admin.pagination.pageOf"
                values={{ page, totalPages: Math.max(1, totalPages) }}
                components={{ strong: <span className="font-semibold text-foreground" /> }}
              />
              {totalElements > 0 && (
                <span className="ml-1 text-muted-foreground/80">
                  {t("admin.wallet.ledger.records", { count: totalElements })}
                </span>
              )}
            </div>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLoadPage(memberId, page - 1)}
                  disabled={page <= 1 || loading}
                  className="h-7 px-2 rounded-lg text-xs gap-1"
                >
                  <ChevronLeft className="w-3 h-3" />
                  {t("shared.prev")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLoadPage(memberId, page + 1)}
                  disabled={page >= totalPages || loading}
                  className="h-7 px-2 rounded-lg text-xs gap-1"
                >
                  {t("shared.next")}
                  <ChevronRight className="w-3 h-3" />
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export function MemberWalletDetailDialog({
  open,
  onOpenChange,
  member,
  wallet,
  loadingWallet,
  actorId,
  isAdjustInlineOpen,
  onToggleAdjustInline,
  onCloseAdjustInline,
  ledgerEntries,
  ledgerPage,
  ledgerTotalPages,
  ledgerTotalElements,
  loadingLedger,
  ledgerOperationFilter,
  ledgerSourceTypeFilter,
  onLedgerOperationFilterChange,
  onLedgerSourceTypeFilterChange,
  onLoadLedgerPage,
  onWalletAdjusted,
}: MemberWalletDetailDialogProps) {
  const { t } = useTranslation("credits")
  const currentAvailable = wallet ? wallet.available : (member?.available ?? 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col p-0 rounded-2xl overflow-hidden shadow-2xl">
        {member && (
          <>
            <DialogHeader className="p-5 pb-4 border-b bg-muted/20 pr-12 sm:pr-14">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-11 w-11 border-2 border-primary/20 shrink-0">
                    {member.avatarUrl && (
                      <AvatarImage src={member.avatarUrl} alt={member.displayName} />
                    )}
                    <AvatarFallback className="bg-primary/10 text-primary font-bold text-sm">
                      {member.displayName?.slice(0, 2).toUpperCase() || "MB"}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="flex items-center gap-2">
                      <DialogTitle className="text-lg font-bold text-foreground">
                        {member.displayName}
                      </DialogTitle>
                      <WalletAccountStatusBadge status={member.accountStatus} />
                    </div>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      <Trans
                        t={t}
                        i18nKey="admin.wallet.detail.header"
                        values={{ memberId: member.memberId, email: member.email }}
                        components={{ id: <span className="font-mono text-primary font-semibold" /> }}
                      />{" "}
                      {member.phone ? t("admin.wallet.detail.phone", { phone: member.phone }) : ""}
                    </DialogDescription>
                  </div>
                </div>

                <Button
                  onClick={onToggleAdjustInline}
                  size="sm"
                  className="h-9 rounded-xl gap-1.5 font-semibold shadow-xs shrink-0 mr-2 sm:mr-3"
                >
                  <PlusCircle className="w-4 h-4" />
                  {isAdjustInlineOpen ? t("admin.wallet.detail.closeForm") : t("admin.wallet.detail.adjust")}
                </Button>
              </div>
            </DialogHeader>

            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {isAdjustInlineOpen && (
                <InlineCreditAdjustmentForm
                  member={member}
                  currentAvailable={currentAvailable}
                  actorId={actorId}
                  onClose={onCloseAdjustInline}
                  onSuccess={onWalletAdjusted}
                />
              )}

              <WalletAvailableCreditsCard
                available={currentAvailable}
                loading={loadingWallet}
              />

              <WalletLedgerSection
                memberId={member.memberId}
                entries={ledgerEntries}
                page={ledgerPage}
                totalPages={ledgerTotalPages}
                totalElements={ledgerTotalElements}
                loading={loadingLedger}
                operationFilter={ledgerOperationFilter}
                sourceTypeFilter={ledgerSourceTypeFilter}
                onOperationChange={onLedgerOperationFilterChange}
                onSourceTypeChange={onLedgerSourceTypeFilterChange}
                onLoadPage={onLoadLedgerPage}
              />
            </div>

            <DialogFooter className="p-4 border-t bg-muted/10">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="rounded-xl h-9 text-xs"
              >
                {t("admin.wallet.detail.close")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
