import { useCallback, useEffect, useRef, useState } from "react"
import { useAuthStore } from "@/stores/auth-store"
import { creditsApi } from "@/services/credits.service"
import { parseApiError } from "@/lib/errorHandler"
import i18n from "@/lib/i18n"
import { CREDIT_ERROR_CODE_MESSAGES } from "@/constants/credits"
import type {
  CreditOrderDetail,
  CreditPackage,
} from "@/types/credits"

import { getStoredPurchaseIntent, saveStoredPurchaseIntent, clearStoredPurchaseIntent,
  saveStoredPendingPayment, clearStoredPendingPayment } from "./credit-payment-storage"
export { getIntentStorageKey, getPaymentStorageKey, getStoredPurchaseIntent, saveStoredPurchaseIntent,
  clearStoredPurchaseIntent, getStoredPendingPayment, saveStoredPendingPayment, clearStoredPendingPayment } from "./credit-payment-storage"

export interface UseCreditPurchaseReturn {
  selectedPackage: CreditPackage | null
  idempotencyKey: string | null
  isSubmitting: boolean
  isFeatureDisabled: boolean
  lastError: string | null
  errorCode: number | null
  successResult: CreditOrderDetail | null
  hasPendingRetry: boolean
  creatingNotice: string | null
  selectPackage: (pkg: CreditPackage) => void
  resetPurchaseState: () => void
  startNewTransaction: () => void
  executePurchase: () => Promise<CreditOrderDetail | null>
}

export function useCreditPurchase(
  onPurchaseSuccess?: (detail: CreditOrderDetail) => void,
  onOrderKnown?: (detail: CreditOrderDetail) => void
): UseCreditPurchaseReturn {
  const userSession = useAuthStore((state) => state.userSession)
  const userId = userSession?.userId ? String(userSession.userId) : ""

  const [selectedPackage, setSelectedPackage] = useState<CreditPackage | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isFeatureDisabled, setIsFeatureDisabled] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const [errorCode, setErrorCode] = useState<number | null>(null)
  const [successResult, setSuccessResult] = useState<CreditOrderDetail | null>(null)
  const [hasPendingRetry, setHasPendingRetry] = useState(false)
  const [creatingNotice, setCreatingNotice] = useState<string | null>(null)

  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  // Khoá đồng bộ chống double-click ngay lập tức trước khi React re-render
  const inFlightRef = useRef(false)

  // Khôi phục intent dở dang từ sessionStorage khi hook khởi tạo hoặc đổi user
  useEffect(() => {
    if (!userId) {
      setSelectedPackage(null)
      setIdempotencyKey(null)
      setHasPendingRetry(false)
      setCreatingNotice(null)
      return
    }

    const saved = getStoredPurchaseIntent(userId)
    if (saved && saved.packageId) {
      setIdempotencyKey(saved.idempotencyKey)
      setHasPendingRetry(true)
      if (saved.lastError) {
        setLastError(saved.lastError)
      }
      setSelectedPackage({
        id: saved.packageId,
        code: "",
        name: saved.packageName || i18n.t("credits:purchase.packageFallbackName", { id: saved.packageId }),
        creditQuantity: saved.creditQuantity || 0,
        priceVnd: saved.priceVnd || 0,
      })
    }
  }, [userId])

  /**
   * Chọn gói để bắt đầu mua.
   * Nếu đã có intent dở dang cho gói này, tái sử dụng key cũ.
   * Nếu chọn gói khác, sinh key mới bằng crypto.randomUUID().
   */
  const selectPackage = useCallback(
    (pkg: CreditPackage) => {
      setSuccessResult(null)
      setLastError(null)
      setErrorCode(null)
      setIsFeatureDisabled(false)
      setCreatingNotice(null)

      const saved = userId ? getStoredPurchaseIntent(userId) : null
      if (saved && saved.packageId === pkg.id && saved.idempotencyKey) {
        // Tái sử dụng key của intent chưa hoàn tất
        setSelectedPackage(pkg)
        setIdempotencyKey(saved.idempotencyKey)
        setHasPendingRetry(true)
        if (saved.lastError) {
          setLastError(saved.lastError)
        }
      } else {
        // Sinh key mới cho ý định mua mới
        const newKey = crypto.randomUUID()
        setSelectedPackage(pkg)
        setIdempotencyKey(newKey)
        setHasPendingRetry(false)

        if (userId) {
          saveStoredPurchaseIntent({
            userId,
            packageId: pkg.id,
            packageName: pkg.name,
            creditQuantity: pkg.creditQuantity,
            priceVnd: pkg.priceVnd,
            idempotencyKey: newKey,
            createdAt: new Date().toISOString(),
          })
        }
      }
    },
    [userId]
  )

  /**
   * Người dùng chủ động huỷ intent cũ khi order cũ đã terminal hoặc đã được xác nhận
   */
  const startNewTransaction = useCallback(() => {
    // Chỉ cho phép sinh key mới khi không bị kẹt retry chưa rõ kết quả
    if (hasPendingRetry && isSubmitting) {
      console.warn("Cannot start new transaction while request is pending/unresolved.")
      return
    }

    if (selectedPackage && userId) {
      const newKey = crypto.randomUUID()
      setIdempotencyKey(newKey)
      setLastError(null)
      setErrorCode(null)
      setHasPendingRetry(false)
      setIsFeatureDisabled(false)
      setCreatingNotice(null)
      saveStoredPurchaseIntent({
        userId,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        creditQuantity: selectedPackage.creditQuantity,
        priceVnd: selectedPackage.priceVnd,
        idempotencyKey: newKey,
        createdAt: new Date().toISOString(),
      })
    }
  }, [selectedPackage, userId, hasPendingRetry, isSubmitting])

  /**
   * Reset trạng thái hiển thị (ví dụ khi đóng dialog).
   * Lưu ý: KHÔNG xoá intent trong sessionStorage nếu giao dịch đang bị lỗi mạng dở dang,
   * để người dùng mở lại hoặc reload vẫn có thể retry đúng key.
   */
  const resetPurchaseState = useCallback(() => {
    setIsSubmitting(false)
    inFlightRef.current = false
    setSuccessResult(null)
    setLastError(null)
    setErrorCode(null)
    setIsFeatureDisabled(false)
    setCreatingNotice(null)
  }, [])

  /**
   * Thực hiện POST mua gói lượt
   */
  const executePurchase = useCallback(async (): Promise<CreditOrderDetail | null> => {
    if (!selectedPackage || !idempotencyKey || !userId) {
      setLastError(i18n.t("credits:purchase.errors.missingInfo"))
      return null
    }

    // Chặn double-click bằng khoá đồng bộ useRef
    if (inFlightRef.current) {
      console.warn("Purchase request already in flight, ignoring duplicate click.")
      return null
    }

    inFlightRef.current = true
    setIsSubmitting(true)
    setLastError(null)
    setErrorCode(null)
    setIsFeatureDisabled(false)
    setCreatingNotice(null)

    try {
      // FE luôn gửi packageId dạng string
      const response = await creditsApi.createOrder(
        { packageId: String(selectedPackage.id) },
        idempotencyKey
      )

      if (!mounted.current || String(useAuthStore.getState().userSession?.userId) !== userId) return null
      const result = response.data
      const { order, payment } = result

      // 1. Trường hợp: MOCK + PAID
      if (payment.provider === "MOCK" && order.status === "PAID") {
        setSuccessResult(result)
        setHasPendingRetry(false)
        clearStoredPurchaseIntent(userId)
        clearStoredPendingPayment(userId, String(order.id))

        if (onPurchaseSuccess) {
          try {
            onPurchaseSuccess(result)
          } catch (cbErr) {
            console.error("Error in onPurchaseSuccess callback:", cbErr)
          }
        }
        return result
      }

      // 2. Trường hợp: PAYOS + PENDING_PAYMENT
      if (payment.provider === "PAYOS" && order.status === "PENDING_PAYMENT") {
        // Persist and anchor EVERY known pending order, even without a ready checkout URL.
        saveStoredPendingPayment({ userId, orderId: String(order.id), attemptId: String(payment.attemptId),
          packageId: String(order.packageId), orderCode: payment.orderCode, checkoutUrl: payment.checkoutUrl,
          expiresAt: payment.expiresAt, createdAt: order.createdAt })
        clearStoredPurchaseIntent(userId)
        try { onOrderKnown?.(result) } catch { console.warn("Order created; opening order details failed") }
        if (payment.status === "CREATING") {
          setCreatingNotice(i18n.t("credits:purchase.errors.creatingNotice"))
          setHasPendingRetry(false)
          return result
        }

        // Nếu payment đã PENDING và có checkoutUrl
        if (payment.status === "PENDING" && payment.checkoutUrl) {
          // Kiểm tra URL HTTPS hợp lệ
          if (payment.checkoutUrl.startsWith("https://")) {
            // Điều hướng sang trang thanh toán PayOS
            window.location.assign(payment.checkoutUrl)
            return result
          } else {
            setLastError(i18n.t("credits:purchase.errors.insecureCheckoutUrl"))
            return null
          }
        }
      }

      // 3. Trường hợp: PAYOS + PAID (ví dụ retry đơn đã được webhook xác nhận)
      if (order.status === "PAID") {
        setSuccessResult(result)
        setHasPendingRetry(false)
        clearStoredPurchaseIntent(userId)
        clearStoredPendingPayment(userId, String(order.id))

        if (onPurchaseSuccess) {
          try {
            onPurchaseSuccess(result)
          } catch (cbErr) {
            console.error("Error in onPurchaseSuccess callback:", cbErr)
          }
        }
        return result
      }

      // 4. Trường hợp: REQUIRES_REVIEW
      if (order.status === "REQUIRES_REVIEW") {
        setLastError(i18n.t("credits:purchase.errors.requiresReview"))
        setHasPendingRetry(false)
        clearStoredPurchaseIntent(userId)
        return result
      }

      // Fallback
      setSuccessResult(result)
      return result
    } catch (err) {
      if (!mounted.current || String(useAuthStore.getState().userSession?.userId) !== userId) return null
      const parsed = parseApiError(err)
      const errCode = parsed.code ?? parsed.statusCode ?? null
      setErrorCode(errCode)

      // Xử lý riêng các mã lỗi theo contract
      if (parsed.statusCode === 503 || errCode === 4108) {
        setIsFeatureDisabled(true)
        setLastError(CREDIT_ERROR_CODE_MESSAGES[4108] || i18n.t("credits:purchase.errors.featureDisabled"))
      } else if (errCode === 4103) {
        setLastError(i18n.t("credits:purchase.errors.idempotencyConflict"))
      } else if (errCode === 4105) {
        setLastError(i18n.t("credits:purchase.errors.packageUnavailable"))
      } else if (errCode === 4106) {
        setLastError(i18n.t("credits:purchase.errors.orderNotFound"))
      } else if (errCode === 4107) {
        setLastError(i18n.t("credits:purchase.errors.invalidPaymentEvidence"))
      } else if (errCode === 4020 || parsed.statusCode === 500 && String(parsed.userMessage).includes("PayOS")) {
        setLastError(i18n.t("credits:purchase.errors.payosNotConfigured"))
      } else if (errCode === 4021 || parsed.statusCode === 502) {
        setLastError(i18n.t("credits:purchase.errors.payosUnavailable"))
        setHasPendingRetry(true)
      } else if (errCode && CREDIT_ERROR_CODE_MESSAGES[errCode]) {
        setLastError(CREDIT_ERROR_CODE_MESSAGES[errCode])
      } else if (parsed.isNetworkError || (parsed.statusCode != null && parsed.statusCode >= 500)) {
        setLastError(i18n.t("credits:purchase.errors.network"))
        setHasPendingRetry(true)
      } else {
        setLastError(parsed.userMessage || i18n.t("credits:purchase.errors.generic"))
      }

      // Lưu thông tin lỗi vào intent để reload vẫn giữ key
      if (userId && idempotencyKey) {
        saveStoredPurchaseIntent({
          userId,
          packageId: selectedPackage.id,
          packageName: selectedPackage.name,
          creditQuantity: selectedPackage.creditQuantity,
          priceVnd: selectedPackage.priceVnd,
          idempotencyKey,
          createdAt: new Date().toISOString(),
          lastError: parsed.userMessage,
        })
      }

      return null
    } finally {
      inFlightRef.current = false
      if (mounted.current) setIsSubmitting(false)
    }
  }, [selectedPackage, idempotencyKey, userId, onPurchaseSuccess, onOrderKnown])

  return {
    selectedPackage,
    idempotencyKey,
    isSubmitting,
    isFeatureDisabled,
    lastError,
    errorCode,
    successResult,
    hasPendingRetry,
    creatingNotice,
    selectPackage,
    resetPurchaseState,
    startNewTransaction,
    executePurchase,
  }
}
