import axiosClient from "@/lib/axiosClient"
import type {
  ChangePasswordRequest,
  CurrentUser,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from "@/types/auth"
import type { ApiResponse } from "@/types/base"
import { disableReminderPush } from "@/lib/reminder-push"

export const authApi = {
  register(payload: RegisterRequest) {
    return axiosClient.post<
      ApiResponse<RegisterResponse>,
      ApiResponse<RegisterResponse>
    >("/api/auth/register", payload)
  },

  login(payload: LoginRequest) {
    return axiosClient.post<ApiResponse<LoginResponse>, ApiResponse<LoginResponse>>(
      "/api/auth/login",
      payload
    )
  },

  refresh() {
    return axiosClient.post<ApiResponse<LoginResponse>, ApiResponse<LoginResponse>>(
      "/api/auth/refresh"
    )
  },

  async logout() {
    await disableReminderPush().catch(() => {})
    return axiosClient.post<ApiResponse<void>, ApiResponse<void>>(
      "/api/auth/logout"
    )
  },

  changePassword(payload: ChangePasswordRequest) {
    return axiosClient.post<ApiResponse<void>, ApiResponse<void>>(
      "/api/auth/change-password",
      payload
    )
  },

  me() {
    return axiosClient.get<ApiResponse<CurrentUser>, ApiResponse<CurrentUser>>(
      "/api/users/me"
    )
  },
}
