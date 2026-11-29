import type { ReactNode } from "react"
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CircleDollarSign,
  Coins,
  HelpCircle,
  RefreshCw,
  Users,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { formatCreditQuantity, formatDateTime, formatVnd } from "@/constants/credits"
import type { AdminCreditPaymentOverview } from "@/types/credits"
import { Trans, useTranslation } from "react-i18next"
import { currentIntlLocale } from "@/lib/i18n"

interface PaymentKpiCardsProps {
  overview: AdminCreditPaymentOverview | null
  loading: boolean
  error: string | null
  onRetry?: () => void
  isMemberFiltered?: boolean
}

function isZeroOverviewState(overview: AdminCreditPaymentOverview | null, loading: boolean): boolean {
  return Boolean(
    overview &&
      overview.successfulOrderCount === 0 &&
      overview.totalPaidVnd === 0 &&
      !loading
  )
}

function formatOverviewDate(value: string | null | undefined, fallback: string): string {
  return value ? formatDateTime(value) : fallback
}

function formatOverviewCount(value: number | undefined): string {
  return (value ?? 0).toLocaleString(currentIntlLocale())
}

function PaymentKpiErrorCard({
  error,
  onRetry,
}: {
  error: string
  onRetry?: () => void
}) {
  const { t } = useTranslation("credits")

  return (
    <Card className="rounded-2xl border-destructive/30 bg-destructive/5 shadow-xs">
      <CardContent className="p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
        <div className="flex items-center gap-3 text-destructive">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="text-sm font-semibold">{t("admin.kpi.loadError")}</p>
            <p className="text-xs text-muted-foreground">{error}</p>
          </div>
        </div>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="rounded-xl text-xs gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("shared.retry")}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

function KpiMetricCard({
  label,
  icon,
  iconBgClassName,
  loading,
  skeletonWidthClassName,
  value,
  valueClassName,
  valueSuffix,
  hint,
}: {
  label: string
  icon: ReactNode
  iconBgClassName: string
  loading: boolean
  skeletonWidthClassName: string
  value: string
  valueClassName: string
  valueSuffix?: ReactNode
  hint: string
}) {
  return (
    <Card className="rounded-2xl border shadow-xs bg-card transition hover:shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardDescription className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {label}
        </CardDescription>
        <div className={`p-2 rounded-xl ${iconBgClassName}`}>{icon}</div>
      </CardHeader>
      <CardContent className="space-y-1">
        {loading ? (
          <Skeleton className={`h-8 ${skeletonWidthClassName} rounded-lg`} />
        ) : (
          <CardTitle className={`text-2xl font-bold font-mono ${valueClassName}`}>
            {value}
            {valueSuffix}
          </CardTitle>
        )}
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}

function TimestampItem({
  label,
  value,
  loading,
}: {
  label: string
  value: string
  loading: boolean
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Calendar className="w-3.5 h-3.5 text-primary" />
      <span>{label}</span>
      {loading ? (
        <Skeleton className="h-4 w-28 inline-block" />
      ) : (
        <span className="font-mono font-medium text-foreground">{value}</span>
      )}
    </div>
  )
}

function PaymentKpiMetadataBar({
  overview,
  loading,
}: {
  overview: AdminCreditPaymentOverview | null
  loading: boolean
}) {
  const { t } = useTranslation("credits")
  const noneLabel = t("shared.none")

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-muted/30 border text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-4">
        <TimestampItem
          label={t("admin.kpi.firstPaidAt")}
          value={formatOverviewDate(overview?.firstPaidAt, noneLabel)}
          loading={loading}
        />

        <span className="text-muted-foreground/40 hidden sm:inline">•</span>

        <TimestampItem
          label={t("admin.kpi.lastPaidAt")}
          value={formatOverviewDate(overview?.lastPaidAt, noneLabel)}
          loading={loading}
        />
      </div>

      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center gap-1 text-[11px] cursor-help hover:text-foreground transition-colors ml-auto">
              <HelpCircle className="w-3.5 h-3.5 text-muted-foreground" />
              <span>{t("admin.kpi.rulesLabel")}</span>
            </div>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs text-xs p-3 space-y-1.5 leading-relaxed">
            <p className="font-bold text-foreground">{t("admin.kpi.rulesTitle")}</p>
            <p>
              <Trans t={t} i18nKey="admin.kpi.rulesKpi" components={{ strong: <strong />, code: <code /> }} />
            </p>
            <p>
              <Trans t={t} i18nKey="admin.kpi.rulesTable" components={{ strong: <strong />, code: <code /> }} />
            </p>
            <p className="text-muted-foreground text-[11px]">{t("admin.kpi.rulesNote")}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}

export function PaymentKpiCards({
  overview,
  loading,
  error,
  onRetry,
  isMemberFiltered = false,
}: PaymentKpiCardsProps) {
  const { t } = useTranslation("credits")

  if (error) {
    return <PaymentKpiErrorCard error={error} onRetry={onRetry} />
  }

  const isZeroState = isZeroOverviewState(overview, loading)
  const payingMemberStatusKey = overview?.payingMemberCount
    ? "admin.kpi.hasPurchased"
    : "admin.kpi.noOrders"
  const payingMemberLabelKey = isMemberFiltered
    ? "admin.kpi.payingMember"
    : "admin.kpi.payingMembers"
  const payingMemberHintKey = isMemberFiltered
    ? "admin.kpi.payingMemberHint"
    : "admin.kpi.payingMembersHint"

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiMetricCard
          label={t("admin.kpi.totalCollected")}
          icon={<CircleDollarSign className="w-4 h-4" />}
          iconBgClassName="bg-success-500/10 text-success-600"
          loading={loading}
          skeletonWidthClassName="w-32"
          value={formatVnd(overview?.totalPaidVnd ?? 0)}
          valueClassName="text-success-600"
          hint={t("admin.kpi.totalCollectedHint")}
        />

        <KpiMetricCard
          label={t("admin.kpi.totalSold")}
          icon={<Coins className="w-4 h-4" />}
          iconBgClassName="bg-primary/10 text-primary"
          loading={loading}
          skeletonWidthClassName="w-28"
          value={`+${formatCreditQuantity(overview?.totalPurchasedCredits ?? 0)}`}
          valueClassName="text-primary"
          hint={t("admin.kpi.totalSoldHint")}
        />

        <KpiMetricCard
          label={t("admin.kpi.successfulOrders")}
          icon={<CheckCircle2 className="w-4 h-4" />}
          iconBgClassName="bg-primary-500/10 text-primary-600"
          loading={loading}
          skeletonWidthClassName="w-20"
          value={formatOverviewCount(overview?.successfulOrderCount)}
          valueClassName="text-foreground"
          hint={t("admin.kpi.successfulOrdersHint")}
        />

        <KpiMetricCard
          label={t(payingMemberLabelKey)}
          icon={<Users className="w-4 h-4" />}
          iconBgClassName="bg-primary-500/10 text-primary-600"
          loading={loading}
          skeletonWidthClassName="w-20"
          value={formatOverviewCount(overview?.payingMemberCount)}
          valueClassName="text-foreground"
          valueSuffix={
            isMemberFiltered ? (
              <span className="text-xs font-normal text-muted-foreground ml-1.5">
                ({t(payingMemberStatusKey)})
              </span>
            ) : undefined
          }
          hint={t(payingMemberHintKey)}
        />
      </div>

      <PaymentKpiMetadataBar overview={overview} loading={loading} />

      {isZeroState && (
        <div className="p-3 rounded-xl bg-warning-500/10 border border-warning-500/20 text-xs text-warning-700 flex items-center justify-between">
          <span>{t("admin.kpi.zeroState")}</span>
        </div>
      )}
    </div>
  )
}
