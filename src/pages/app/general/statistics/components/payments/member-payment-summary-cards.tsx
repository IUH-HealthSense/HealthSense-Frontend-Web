import { useTranslation } from "react-i18next"
import {
  Coins,
  CreditCard,
  CheckCircle2,
  Wallet,
} from "lucide-react"
import type {
  MemberPaymentStatisticsSummary,
  MemberWalletSummary,
} from "@/types/statistics"
import {
  MemberSummaryCardGrid,
  type MemberSummaryCardItem,
} from "../member-summary-card-grid"

interface MemberPaymentSummaryCardsProps {
  summary: MemberPaymentStatisticsSummary
  wallet: MemberWalletSummary
  startDateStr: string
  endDateStr: string
}

export function MemberPaymentSummaryCards({
  summary,
  wallet,
}: MemberPaymentSummaryCardsProps) {
  const { t } = useTranslation("health")

  const cards: MemberSummaryCardItem[] = [
    {
      id: "paidInPeriod",
      title: t("memberStatistics.payments.summary.paidInPeriod"),
      value: `${summary.paidInPeriodVnd.toLocaleString("vi-VN")} ₫`,
      description: t("memberStatistics.payments.summary.totalPaid", {
        amount: `${summary.totalPaidVnd.toLocaleString("vi-VN")} ₫`,
      }),
      icon: Coins,
      iconColor: "text-warning-600 bg-warning-50",
      accentBorder: "border-warning-100",
      tooltip: t("memberStatistics.payments.summary.paidAtTooltip"),
    },
    {
      id: "purchasedCreditsInPeriod",
      title: t("memberStatistics.payments.summary.purchasedCreditsInPeriod"),
      value: summary.purchasedCreditsInPeriod.toLocaleString("vi-VN"),
      description: t("memberStatistics.payments.summary.totalPurchasedCredits", {
        count: summary.totalPurchasedCredits.toLocaleString("vi-VN"),
      }),
      icon: CreditCard,
      iconColor: "text-primary-600 bg-primary-50",
      accentBorder: "border-primary-100",
      tooltip: t("memberStatistics.payments.summary.paidAtTooltip"),
    },
    {
      id: "successfulOrdersInPeriod",
      title: t("memberStatistics.payments.summary.successfulOrdersInPeriod"),
      value: summary.successfulOrdersInPeriod.toLocaleString("vi-VN"),
      description: t("memberStatistics.payments.summary.totalSuccessfulOrders", {
        count: summary.totalSuccessfulOrders.toLocaleString("vi-VN"),
      }),
      icon: CheckCircle2,
      iconColor: "text-success-600 bg-success-50",
      accentBorder: "border-success-100",
      tooltip: t("memberStatistics.payments.summary.paidAtTooltip"),
    },
    {
      id: "walletAvailable",
      title: t("memberStatistics.payments.summary.walletAvailable"),
      value: wallet.available.toLocaleString("vi-VN"),
      description: t("memberStatistics.payments.summary.walletDetails", {
        balance: wallet.balance.toLocaleString("vi-VN"),
        reserved: wallet.reserved.toLocaleString("vi-VN"),
      }),
      icon: Wallet,
      iconColor: "text-cyan-600 bg-cyan-50",
      accentBorder: "border-cyan-100",
      tooltip: null,
    },
  ]

  return <MemberSummaryCardGrid cards={cards} />
}
