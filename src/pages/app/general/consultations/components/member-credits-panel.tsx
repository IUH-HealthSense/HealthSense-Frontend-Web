import { useState, useEffect } from "react"
import { useSearchParams, useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import {
  Coins,
  History,
  Package,
  RefreshCw,
  ShoppingBag,
} from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

import { useCreditsData } from "@/pages/app/general/credits/hooks/use-credits-data"
import { useCreditPurchase } from "@/pages/app/general/credits/hooks/use-credit-purchase"
import { WalletSummaryCards } from "@/pages/app/general/credits/components/wallet-summary-cards"
import { PackagesGrid } from "@/pages/app/general/credits/components/packages-grid"
import { PurchaseDialog } from "@/pages/app/general/credits/components/purchase-dialog"
import { OrdersHistoryTable } from "@/pages/app/general/credits/components/orders-history-table"
import { OrderDetailDialog } from "@/pages/app/general/credits/components/order-detail-dialog"
import { CreditLedgerTable } from "@/pages/app/general/credits/components/credit-ledger-table"
import { MemberPaymentKpiCards } from "@/pages/app/general/credits/components/member-payment-kpi-cards"
import { MemberPaymentFilterBar } from "@/pages/app/general/credits/components/member-payment-filter-bar"
import { useAuthStore } from "@/stores/auth-store"
import { getStoredPendingPayment } from "@/pages/app/general/credits/hooks/credit-payment-storage"
import { PendingOrdersRecovery } from "@/pages/app/general/credits/components/pending-orders-recovery"
import type { CreditPackage } from "@/types/credits"

export function MemberCreditsPanel() {
  const userId = useAuthStore(state => state.userSession?.userId)
  return <MemberCreditsWorkspace key={userId} />
}

function MemberCreditsWorkspace() {
  const userId = useAuthStore(state => state.userSession?.userId)
  const { t } = useTranslation("consultation")
  const navigate = useNavigate()
  const { toast } = useToast()

  const [searchParams, setSearchParams] = useSearchParams()
  const creditSubTab = searchParams.get("creditTab") || "packages"
  const orderIdParam = searchParams.get("orderId")

  // Modal states
  const [purchaseDialogOpen, setPurchaseDialogOpen] = useState(false)
  const detailOrderId = orderIdParam
  const detailDialogOpen = Boolean(orderIdParam)

  // Data hook
  const {
    wallet,
    loadingWallet,
    walletError,
    loadWallet,
    updateWalletDirectly,

    packages,
    loadingPackages,
    packagesError,
    isFeatureDisabled,
    loadPackages,

    overview,
    loadingOverview,
    overviewError,
    loadOverview,

    orders,
    ordersPage,
    ordersSize,
    loadingOrders,
    ordersError,
    loadOrders,
    handlePageChange,
    handlePageSizeChange,

    datePreset,
    dateFrom,
    dateTo,
    orderStatus,
    handleDatePresetChange,
    handleStatusChange,
    resetFilters,
    refreshOrdersTab,

    ledger,
    ledgerPage,
    loadingLedger,
    ledgerError,
    loadLedger,

    refreshAll,
  } = useCreditsData()

  const handleOpenOrderDetail = (orderId: string) => {
    setSearchParams((prev) => {
      prev.set("tab", "credits")
      prev.set("orderId", orderId)
      return prev
    })
  }

  // Purchase hook
  const purchaseState = useCreditPurchase((detail) => {
    toast({
      title: t("creditsPanel.toast.successTitle"),
      description: t("creditsPanel.toast.purchaseSuccess"),
    })

    if (detail.wallet) {
      updateWalletDirectly(detail.wallet)
    }

    void loadOverview({ from: dateFrom, to: dateTo })
    void loadOrders({ page: 1, size: ordersSize, status: orderStatus, from: dateFrom, to: dateTo })
    void loadLedger(1)
    void loadPackages()
  }, detail => {
    setPurchaseDialogOpen(false)
    handleOpenOrderDetail(String(detail.order.id))
  })

  // Nếu PayOS điều hướng về có query params, chuyển tiếp về trang payment-result
  useEffect(() => {
    const codeParam = searchParams.get("code")
    const statusParam = searchParams.get("status")
    const cancelParam = searchParams.get("cancel")

    if (codeParam || statusParam || cancelParam) {
      navigate(`/app/general/credits/payment/result?${searchParams.toString()}`, { replace: true })
    }
  }, [searchParams, navigate])

  const handleSelectPackage = (pkg: CreditPackage) => {
    purchaseState.selectPackage(pkg)
    setPurchaseDialogOpen(true)
  }

  const handleCloseOrderDetail = (open: boolean) => {
    if (!open) {
      setSearchParams((prev) => {
        prev.delete("orderId")
        return prev
      })
    }
  }

  const handleSubTabChange = (newSubTab: string) => {
    setSearchParams((prev) => {
      prev.set("tab", "credits")
      prev.set("creditTab", newSubTab)
      return prev
    })
  }

  return (
    <div className="space-y-6">
      {/* 1. Wallet Overview Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground flex items-center gap-2">
            <Coins className="w-5 h-5 text-primary" />
            {t("creditsPanel.title")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("creditsPanel.subtitle")}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refreshAll()}
          disabled={loadingWallet || loadingPackages || loadingOrders || loadingLedger || loadingOverview}
          className="gap-2 shadow-xs shrink-0"
        >
          <RefreshCw
            className={`h-4 w-4 ${
              loadingWallet || loadingPackages || loadingOrders || loadingLedger || loadingOverview
                ? "animate-spin"
                : ""
            }`}
          />
          {t("creditsPanel.refresh")}
        </Button>
      </div>

      {/* 2. Wallet Summary Cards */}
      <WalletSummaryCards
        wallet={wallet}
        loading={loadingWallet}
        error={walletError}
        onRetry={loadWallet}
      />

      {!orderIdParam && <PendingOrdersRecovery onOpen={handleOpenOrderDetail}
        fallbackOrderId={userId == null ? null : getStoredPendingPayment(userId)?.orderId} />}

      {/* 3. Sub Tabs */}
      <Tabs value={creditSubTab} onValueChange={handleSubTabChange} className="space-y-6">
        <div className="border-b border-border pb-1">
          <TabsList className="bg-muted/60 p-1">
            <TabsTrigger value="packages" className="gap-2 text-xs font-medium">
              <Package className="h-4 w-4" />
              {t("creditsPanel.tabs.packages")}
            </TabsTrigger>
            <TabsTrigger value="orders" className="gap-2 text-xs font-medium">
              <ShoppingBag className="h-4 w-4" />
              {t("creditsPanel.tabs.orders")}
            </TabsTrigger>
            <TabsTrigger value="ledger" className="gap-2 text-xs font-medium">
              <History className="h-4 w-4" />
              {t("creditsPanel.tabs.ledger")}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Gói lượt tư vấn */}
        <TabsContent value="packages" className="space-y-4 focus-visible:outline-hidden">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-foreground">
                {t("creditsPanel.packages.title")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("creditsPanel.packages.description")}
              </p>
            </div>
          </div>

          <PackagesGrid
            packages={packages}
            loading={loadingPackages}
            error={packagesError}
            isFeatureDisabled={isFeatureDisabled}
            onSelectPackage={handleSelectPackage}
            onRetry={loadPackages}
          />
        </TabsContent>

        {/* Tab 2: Lịch sử đơn mua & Tổng kết */}
        <TabsContent value="orders" className="space-y-6 focus-visible:outline-hidden">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-foreground">{t("creditsPanel.orders.title")}</h3>
              <p className="text-xs text-muted-foreground">
                {t("creditsPanel.orders.description")}
              </p>
            </div>
          </div>

          {/* KPI Cards */}
          <MemberPaymentKpiCards
            overview={overview}
            loading={loadingOverview}
            error={overviewError}
            onRetry={() => void loadOverview({ from: dateFrom, to: dateTo })}
          />

          {/* Filter Bar */}
          <MemberPaymentFilterBar
            preset={datePreset}
            onPresetChange={handleDatePresetChange}
            status={orderStatus}
            onStatusChange={handleStatusChange}
            pageSize={ordersSize}
            onPageSizeChange={handlePageSizeChange}
            onRefresh={() => void refreshOrdersTab()}
            onReset={resetFilters}
            loading={loadingOverview || loadingOrders}
          />

          {/* Table */}
          <OrdersHistoryTable
            ordersData={orders}
            loading={loadingOrders}
            error={ordersError}
            page={ordersPage}
            onPageChange={handlePageChange}
            onViewDetail={handleOpenOrderDetail}
            onRetry={() => void loadOrders()}
            isFiltered={datePreset !== "all" || Boolean(orderStatus)}
            onResetFilters={resetFilters}
          />
        </TabsContent>

        {/* Tab 3: Biến động lượt */}
        <TabsContent value="ledger" className="space-y-4 focus-visible:outline-hidden">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-foreground">
                {t("creditsPanel.ledger.title")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("creditsPanel.ledger.description")}
              </p>
            </div>
          </div>

          <CreditLedgerTable
            ledgerData={ledger}
            loading={loadingLedger}
            error={ledgerError}
            page={ledgerPage}
            onPageChange={loadLedger}
            onViewOrderDetail={handleOpenOrderDetail}
            onRetry={() => void loadLedger(ledgerPage)}
          />
        </TabsContent>
      </Tabs>

      {/* 4. Dialogs */}
      <PurchaseDialog
        open={purchaseDialogOpen}
        onOpenChange={setPurchaseDialogOpen}
        purchaseState={purchaseState}
        onViewOrderDetail={handleOpenOrderDetail}
      />

      <OrderDetailDialog
        orderId={detailOrderId}
        open={detailDialogOpen}
        onOpenChange={handleCloseOrderDetail}
        onWalletUpdated={updateWalletDirectly}
      />
    </div>
  )
}
