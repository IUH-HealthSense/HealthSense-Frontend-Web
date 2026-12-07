import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios"

import { env } from "@/config"
import { currentLanguage } from "@/lib/i18n"
import { useAuthStore } from "@/stores/auth-store"
import type { LoginResponse } from "@/types/auth"
import type { ApiResponse, ErrorResponse } from "@/types/base"
import { parseJsonPreservingUnsafeIntegers } from "@/lib/json"

const axiosClient = axios.create({
  baseURL: env.API_BASE_URL,
  timeout: 10000,
  withCredentials: true,
  transformResponse: [parseJsonPreservingUnsafeIntegers],
  headers: {
    "Content-Type": "application/json",
  },
})

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean
}

let refreshPromise: Promise<string | null> | null = null

/** Backend trả thông báo lỗi theo ngôn ngữ đang chọn trên giao diện (header `lang`: vi | en). */
function languageHeaders() {
  const lang = currentLanguage()
  return { lang, "Accept-Language": lang }
}

function isAuthEndpoint(url?: string) {
  return Boolean(
    url?.includes("/api/auth/login") ||
      url?.includes("/api/auth/register") ||
      url?.includes("/api/auth/refresh") ||
      url?.includes("/api/auth/forgot-password")
  )
}

export async function refreshAccessToken() {
  refreshPromise ??= axios
    .post<ApiResponse<LoginResponse>>(`${env.API_BASE_URL}/api/auth/refresh`, undefined, {
      withCredentials: true,
      transformResponse: [parseJsonPreservingUnsafeIntegers],
      headers: {
        "Content-Type": "application/json",
        ...languageHeaders(),
      },
    })
    .then((response) => {
      const authData = response.data.data
      useAuthStore.getState().setAuthenticatedSession(
        authData.accessToken,
        authData.userSession
      )
      return authData.accessToken
    })
    .catch(() => {
      useAuthStore.getState().clearAuth()
      return null
    })
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise
}

axiosClient.interceptors.request.use(
  (config) => {
    config.headers.set(languageHeaders())
    const token = useAuthStore.getState().accessToken
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

axiosClient.interceptors.response.use(
  (response) => response.data,
  async (error: AxiosError<ErrorResponse>) => {
    const originalRequest = error.config as RetriableRequestConfig | undefined

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true

      const newToken = await refreshAccessToken()
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return axiosClient(originalRequest)
      }

      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.assign("/login")
      }
    }

    return Promise.reject(error)
  }
)

export { axiosClient }
export default axiosClient
