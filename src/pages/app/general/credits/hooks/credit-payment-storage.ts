import type { CreditPurchaseIntent, PendingCreditPayment } from "@/types/credits"

export function getIntentStorageKey(userId: string | number) {
  return `healthsense.creditIntent.${userId}`
}

export function getPaymentStorageKey(userId: string | number) {
  return `healthsense.creditPayment.${userId}`
}

export function getStoredPurchaseIntent(userId: string | number): CreditPurchaseIntent | null {
  if (typeof window === "undefined" || !userId) return null
  try {
    const raw = window.sessionStorage.getItem(getIntentStorageKey(userId))
    if (!raw) return null
    const intent = JSON.parse(raw) as CreditPurchaseIntent
    return intent.userId === String(userId) && typeof intent.idempotencyKey === "string" ? intent : null
  } catch {
    return null
  }
}

export function saveStoredPurchaseIntent(intent: CreditPurchaseIntent): void {
  if (typeof window === "undefined" || !intent.userId) return
  try {
    window.sessionStorage.setItem(getIntentStorageKey(intent.userId), JSON.stringify(intent))
  } catch (err) {
    console.error("Failed to save purchase intent to sessionStorage", err)
  }
}

export function clearStoredPurchaseIntent(userId: string | number): void {
  if (typeof window === "undefined" || !userId) return
  try {
    window.sessionStorage.removeItem(getIntentStorageKey(userId))
  } catch (err) {
    console.error("Failed to clear purchase intent from sessionStorage", err)
  }
}

function parsePending(raw: string | null, userId: string): PendingCreditPayment | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as PendingCreditPayment
    return value.userId === userId && typeof value.orderId === "string" && value.orderId.trim() ? value : null
  } catch { return null }
}

export function getStoredPendingPayment(userId: string | number): PendingCreditPayment | null {
  if (typeof window === "undefined" || !userId) return null
  const owner = String(userId), key = getPaymentStorageKey(userId)
  try {
    const local = parsePending(window.localStorage.getItem(key), owner)
    if (local) return local
  } catch { /* Fall back to this tab if durable storage is unavailable. */ }
  try {
    const legacy = parsePending(window.sessionStorage.getItem(key), owner)
    if (legacy) {
      try { window.localStorage.setItem(key, JSON.stringify(legacy)); window.sessionStorage.removeItem(key) } catch { /* Keep legacy copy. */ }
    }
    return legacy
  } catch { return null }
}

export function saveStoredPendingPayment(payment: PendingCreditPayment): void {
  if (typeof window === "undefined" || !payment.userId || !payment.orderId) return
  const key = getPaymentStorageKey(payment.userId)
  try { window.localStorage.setItem(key, JSON.stringify(payment)); window.sessionStorage.removeItem(key); return } catch { /* Tab fallback. */ }
  try { window.sessionStorage.setItem(key, JSON.stringify(payment)) } catch { /* URL/backend recovery remains available. */ }
}

export function clearStoredPendingPayment(userId: string | number, expectedOrderId?: string): void {
  if (typeof window === "undefined" || !userId) return
  const key = getPaymentStorageKey(userId)
  for (const kind of ["localStorage", "sessionStorage"] as const) {
    try {
      const stored = parsePending(window[kind].getItem(key), String(userId))
      if (stored && (!expectedOrderId || stored.orderId === expectedOrderId)) window[kind].removeItem(key)
    } catch { /* Never turn a confirmed payment into an error because of browser storage. */ }
  }
}
