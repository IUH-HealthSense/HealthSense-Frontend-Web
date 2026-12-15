import { useEffect } from "react"
import { creditsApi } from "@/services/credits.service"
import { recoverCreditOrder } from "./credit-order-recovery"
import { usePaymentVerification } from "./use-payment-verification"

export function useCreditOrderRecovery(enabled: boolean, orderCode?: string | null) {
  const recovery = usePaymentVerification({
    identity: enabled ? `recover-credit:${orderCode || "pending"}` : null,
    load: signal => recoverCreditOrder({
      orderCode, signal,
      byPaymentCode: async (code, signal) => (await creditsApi.getOrderByPaymentCode(code, signal)).data,
      pendingPage: async (page, signal) => (await creditsApi.getOrders({ status: "PENDING_PAYMENT", page, size: 100 }, signal)).data,
    }),
    isPending: data => data.candidates.length > 0,
  })
  const { check } = recovery
  useEffect(() => {
    if (!enabled) return
    const refresh = () => { void check() }
    window.addEventListener("credits:refresh", refresh)
    return () => window.removeEventListener("credits:refresh", refresh)
  }, [enabled, check])
  return recovery
}
