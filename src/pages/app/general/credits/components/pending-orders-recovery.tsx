import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { useCreditOrderRecovery } from "../hooks/use-credit-order-recovery"

export function PendingOrdersRecovery({ onOpen, fallbackOrderId }: {
  onOpen: (id: string) => void
  fallbackOrderId?: string | null
}) {
  const recovery = useCreditOrderRecovery(true)
  return <RecoveryNotice recovery={recovery} onOpen={onOpen} fallbackOrderId={fallbackOrderId} />
}

// Kept separate so a payment result page can use the same recovery state to anchor its URL.
export function RecoveryNotice({ recovery, onOpen, fallbackOrderId }: {
  recovery: ReturnType<typeof useCreditOrderRecovery>
  onOpen: (id: string) => void
  fallbackOrderId?: string | null
}) {
  const { t } = useTranslation("credits")
  const orders = recovery.data?.candidates || []
  if (recovery.phase === "verified" && !orders.length && !recovery.data?.orderId) return null
  return <div className="space-y-3 rounded-xl border border-primary-200 bg-primary-50/40 p-4 text-sm">
    <p role="status" className="font-semibold">{t(recovery.phase === "checking" ? "recovery.checking"
      : recovery.phase === "unverified" ? "recovery.unverified" : "recovery.pending")}</p>
    {orders.map(order => <div key={order.id} className="flex flex-wrap items-center justify-between gap-2">
      <span>{t("recovery.order", { id: order.id, name: order.packageName })}</span>
      <Button type="button" size="sm" variant="outline" onClick={() => onOpen(String(order.id))}>{t("recovery.open")}</Button>
    </div>)}
    {recovery.phase === "unverified" && <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => void recovery.check()}>{t("recovery.retry")}</Button>
      {fallbackOrderId && <Button type="button" variant="outline" size="sm" onClick={() => onOpen(fallbackOrderId)}>{t("recovery.cached", { id: fallbackOrderId })}</Button>}
    </div>}
  </div>
}
