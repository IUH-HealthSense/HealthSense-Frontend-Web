import type { CreditOrderDetail, CreditOrderSummary } from "@/types/credits"
import type { PageResponse } from "@/types/base"

export interface CreditOrderRecovery {
  orderId: string | null
  candidates: CreditOrderSummary[]
}

/** No "latest order" guess and no automatic POST when recovering a lost payment identity. */
export async function recoverCreditOrder(options: {
  orderCode?: string | null
  signal: AbortSignal
  byPaymentCode: (code: string, signal: AbortSignal) => Promise<CreditOrderDetail>
  pendingPage: (page: number, signal: AbortSignal) => Promise<PageResponse<CreditOrderSummary>>
}): Promise<CreditOrderRecovery> {
  options.signal.throwIfAborted()
  if (options.orderCode) {
    const detail = await options.byPaymentCode(options.orderCode, options.signal)
    options.signal.throwIfAborted()
    return { orderId: String(detail.order.id), candidates: [] }
  }
  const candidates = new Map<string, CreditOrderSummary>()
  let maxTotal = 0
  for (let page = 1; ; page++) {
    const result = await options.pendingPage(page, options.signal)
    options.signal.throwIfAborted()
    maxTotal = Math.max(maxTotal, result.totalElements)
    for (const order of result.content) {
      if (order.status === "PENDING_PAYMENT") candidates.set(String(order.id), order)
    }
    if (!result.hasMore) break
  }
  const list = [...candidates.values()]
  return { candidates: list, orderId: maxTotal === 1 && list.length === 1 ? String(list[0].id) : null }
}
