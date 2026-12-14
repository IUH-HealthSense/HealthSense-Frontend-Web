import { creditsApi } from "@/services/credits.service"
import type { CreditOrderDetail } from "@/types/credits"
import { usePaymentVerification } from "./use-payment-verification"

export function useCreditOrderVerification(orderId: string | null, onVerified?: (data: CreditOrderDetail) => void) {
  return usePaymentVerification<CreditOrderDetail>({
    identity: orderId,
    load: async signal => {
      if (!orderId) throw Error("Missing order ID")
      const data = (await creditsApi.getOrder(orderId, signal)).data
      if (String(data.order.id) !== orderId) throw Error("Unexpected payment order")
      return data
    },
    isPending: data => data.order.status === "PENDING_PAYMENT",
    onVerified,
  })
}
