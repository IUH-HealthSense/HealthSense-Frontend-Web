import axiosClient from "@/lib/axiosClient"
import type { ApiResponse, PageResponse } from "@/types/base"
import type {
  AdminCreditLedgerEntry,
  AdminCreditLedgerFilterParams,
  AdminCreditOrderDetail,
  AdminCreditOrdersFilterParams,
  AdminCreditOrderSummary,
  AdminCreditPackage,
  AdminCreditPaymentOverview,
  AdminCreditPaymentOverviewParams,
  AdminMemberCreditSummary,
  AdminMemberCreditsFilterParams,
  AdminMemberWallet,
  CreateAdminCreditPackageRequest,
  CreateCreditOrderRequest,
  CreditAdjustmentRequest,
  CreditMutationResponse,
  CreditOrderDetail,
  CreditOrderSummary,
  CreditPackage,
  CreditWallet,
  CreditLedgerEntry,
  MemberCreditPaymentOverview,
  MemberCreditPaymentOverviewParams,
  MemberCreditOrdersFilterParams,
  UpdateAdminCreditPackageRequest,
} from "@/types/credits"

export interface GetLedgerParams {
  page?: number
  size?: number
}

export type GetOrdersParams = MemberCreditOrdersFilterParams

export const creditsApi = {
  /**
   * API 1: Lấy danh sách gói lượt tư vấn đang mở bán (ACTIVE)
   * GET /api/credits/packages
   */
  getPackages() {
    return axiosClient.get<ApiResponse<CreditPackage[]>, ApiResponse<CreditPackage[]>>(
      "/api/credits/packages"
    )
  },

  /**
   * API 2: Lấy thông tin ví lượt của member hiện tại
   * GET /api/credits/wallet
   */
  getWallet() {
    return axiosClient.get<ApiResponse<CreditWallet>, ApiResponse<CreditWallet>>(
      "/api/credits/wallet"
    )
  },

  /**
   * API 3: Lấy lịch sử biến động lượt tư vấn (Ledger)
   * GET /api/credits/ledger?page=1&size=10
   */
  getLedger(params?: GetLedgerParams) {
    const page = params?.page ?? 1
    const size = params?.size ?? 10
    return axiosClient.get<
      ApiResponse<PageResponse<CreditLedgerEntry>>,
      ApiResponse<PageResponse<CreditLedgerEntry>>
    >("/api/credits/ledger", {
      params: { page, size },
    })
  },

  /**
   * API 4: Mua gói lượt bằng phương thức giả lập MOCK
   * POST /api/credits/orders
   * Yêu cầu header Idempotency-Key và payload { packageId: string }
   */
  createOrder(payload: CreateCreditOrderRequest, idempotencyKey: string) {
    return axiosClient.post<
      ApiResponse<CreditOrderDetail>,
      ApiResponse<CreditOrderDetail>
    >("/api/credits/orders", payload, {
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    })
  },

  /**
   * Member API: Tổng quan thanh toán token của Member
   * GET /api/credits/payments/overview
   */
  getPaymentOverview(params?: MemberCreditPaymentOverviewParams) {
    const queryParams: Record<string, string> = {}
    if (params?.from?.trim()) queryParams.from = params.from.trim()
    if (params?.to?.trim()) queryParams.to = params.to.trim()
    return axiosClient.get<
      ApiResponse<MemberCreditPaymentOverview>,
      ApiResponse<MemberCreditPaymentOverview>
    >("/api/credits/payments/overview", {
      params: queryParams,
    })
  },

  /**
   * API 5: Lấy danh sách lịch sử các đơn mua lượt của member
   * GET /api/credits/orders?page=1&size=10
   */
  getOrders(params?: GetOrdersParams, signal?: AbortSignal) {
    const page = params?.page ?? 1
    const size = params?.size ?? 10
    const queryParams: Record<string, string | number> = { page, size }
    if (params?.status && String(params.status) !== "ALL") queryParams.status = params.status
    if (params?.from?.trim()) queryParams.from = params.from.trim()
    if (params?.to?.trim()) queryParams.to = params.to.trim()
    return axiosClient.get<
      ApiResponse<PageResponse<CreditOrderSummary>>,
      ApiResponse<PageResponse<CreditOrderSummary>>
    >("/api/credits/orders", {
      params: queryParams, signal,
    })
  },

  getOrder(orderId: string, signal?: AbortSignal) {
    return axiosClient.get<
      ApiResponse<CreditOrderDetail>,
      ApiResponse<CreditOrderDetail>
    >(`/api/credits/orders/${orderId}`, { signal })
  },
  getOrderById(orderId: string) {
    return this.getOrder(orderId)
  },
  getOrderByPaymentCode(orderCode: string, signal?: AbortSignal) {
    return axiosClient.get<ApiResponse<CreditOrderDetail>, ApiResponse<CreditOrderDetail>>(
      `/api/credits/orders/by-payment-code/${encodeURIComponent(orderCode)}`, { signal }
    )
  },

  /**
   * API 7: Hủy đơn mua lượt đang ở trạng thái PENDING_PAYMENT
   * POST /api/credits/orders/{orderId}/cancel
   */
  cancelOrder(orderId: string) {
    return axiosClient.post<
      ApiResponse<CreditOrderDetail>,
      ApiResponse<CreditOrderDetail>
    >(`/api/credits/orders/${orderId}/cancel`)
  },

  /* =========================================================================
   * ADMIN & SUPER_ADMIN APIs (Batch 1-4)
   * ========================================================================= */

  /**
   * ADMIN API 1: Danh sách toàn bộ gói lượt tư vấn (ACTIVE & INACTIVE)
   * GET /api/admin/credits/packages
   */
  adminGetPackages() {
    return axiosClient.get<
      ApiResponse<AdminCreditPackage[]>,
      ApiResponse<AdminCreditPackage[]>
    >("/api/admin/credits/packages")
  },

  /**
   * ADMIN API 2: Tạo gói lượt mới (mặc định INACTIVE)
   * POST /api/admin/credits/packages
   */
  adminCreatePackage(payload: CreateAdminCreditPackageRequest) {
    return axiosClient.post<
      ApiResponse<AdminCreditPackage>,
      ApiResponse<AdminCreditPackage>
    >("/api/admin/credits/packages", payload)
  },

  /**
   * ADMIN API 3: Cập nhật gói lượt tư vấn (Optimistic lock với version)
   * PATCH /api/admin/credits/packages/{packageId}
   */
  adminUpdatePackage(packageId: string, payload: UpdateAdminCreditPackageRequest) {
    return axiosClient.patch<
      ApiResponse<AdminCreditPackage>,
      ApiResponse<AdminCreditPackage>
    >(`/api/admin/credits/packages/${packageId}`, payload)
  },

  /**
   * ADMIN API Đợt 6: Danh sách Member kèm số dư lượt (Directory)
   * GET /api/admin/credits/members
   */
  adminGetMembers(params?: AdminMemberCreditsFilterParams) {
    const page = params?.page ?? 1
    const size = params?.size ?? 20
    const queryParams: Record<string, string | number> = { page, size }
    if (params?.keyword?.trim()) {
      queryParams.keyword = params.keyword.trim()
    }
    if (params?.status && String(params.status) !== "ALL") {
      queryParams.status = params.status
    }
    return axiosClient.get<
      ApiResponse<PageResponse<AdminMemberCreditSummary>>,
      ApiResponse<PageResponse<AdminMemberCreditSummary>>
    >("/api/admin/credits/members", {
      params: queryParams,
    })
  },

  /**
   * ADMIN API 4: Tra cứu ví lượt của một Member
   * GET /api/admin/credits/wallets/{memberId}
   */
  adminGetWallet(memberId: string) {
    return axiosClient.get<
      ApiResponse<AdminMemberWallet>,
      ApiResponse<AdminMemberWallet>
    >(`/api/admin/credits/wallets/${memberId}`)
  },

  /**
   * ADMIN API 5: Tra cứu lịch sử biến động (Ledger) của một Member
   * GET /api/admin/credits/wallets/{memberId}/ledger
   */
  adminGetLedger(memberId: string, params?: AdminCreditLedgerFilterParams) {
    const page = params?.page ?? 1
    const size = params?.size ?? 10
    return axiosClient.get<
      ApiResponse<PageResponse<AdminCreditLedgerEntry>>,
      ApiResponse<PageResponse<AdminCreditLedgerEntry>>
    >(`/api/admin/credits/wallets/${memberId}/ledger`, {
      params: {
        page,
        size,
        ...(params?.operation ? { operation: params.operation } : {}),
        ...(params?.sourceType ? { sourceType: params.sourceType } : {}),
        ...(params?.from ? { from: params.from } : {}),
        ...(params?.to ? { to: params.to } : {}),
      },
    })
  },

  /**
   * ADMIN API: KPI tổng quan thanh toán token
   * GET /api/admin/credits/payments/overview
   */
  adminGetPaymentOverview(params?: AdminCreditPaymentOverviewParams) {
    const queryParams: Record<string, string> = {}
    if (params?.memberId?.trim()) queryParams.memberId = params.memberId.trim()
    if (params?.from?.trim()) queryParams.from = params.from.trim()
    if (params?.to?.trim()) queryParams.to = params.to.trim()

    return axiosClient.get<
      ApiResponse<AdminCreditPaymentOverview>,
      ApiResponse<AdminCreditPaymentOverview>
    >("/api/admin/credits/payments/overview", {
      params: queryParams,
    })
  },

  /**
   * ADMIN API 6: Tra cứu danh sách đơn mua lượt toàn hệ thống
   * GET /api/admin/credits/orders
   */
  adminGetOrders(params?: AdminCreditOrdersFilterParams) {
    const page = params?.page ?? 1
    const size = params?.size ?? 20
    const queryParams: Record<string, string | number> = { page, size }
    if (params?.memberId?.trim()) queryParams.memberId = params.memberId.trim()
    if (params?.status && String(params.status) !== "ALL") queryParams.status = params.status
    if (params?.provider && String(params.provider) !== "ALL") queryParams.provider = params.provider
    if (params?.from?.trim()) queryParams.from = params.from.trim()
    if (params?.to?.trim()) queryParams.to = params.to.trim()

    return axiosClient.get<
      ApiResponse<PageResponse<AdminCreditOrderSummary>>,
      ApiResponse<PageResponse<AdminCreditOrderSummary>>
    >("/api/admin/credits/orders", {
      params: queryParams,
    })
  },

  /**
   * ADMIN API 7: Chi tiết đơn mua lượt kèm danh sách payment attempts
   * GET /api/admin/credits/orders/{orderId}
   */
  adminGetOrderDetail(orderId: string) {
    return axiosClient.get<
      ApiResponse<AdminCreditOrderDetail>,
      ApiResponse<AdminCreditOrderDetail>
    >(`/api/admin/credits/orders/${orderId}`)
  },

  /**
   * ADMIN API 8: Điều chỉnh lượt thủ công (Adjustment)
   * POST /api/admin/credits/wallets/{memberId}/adjustments
   */
  adminAdjustCredits(
    memberId: string,
    payload: CreditAdjustmentRequest,
    idempotencyKey: string
  ) {
    return axiosClient.post<
      ApiResponse<CreditMutationResponse>,
      ApiResponse<CreditMutationResponse>
    >(`/api/admin/credits/wallets/${memberId}/adjustments`, payload, {
      headers: {
        "Idempotency-Key": idempotencyKey,
      },
    })
  },
}
