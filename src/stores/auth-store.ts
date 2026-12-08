import { create } from "zustand"

import { USER_SESSION_STORAGE_KEY } from "@/constants/storage"
import { clearReminderBrowser } from "@/lib/reminder-browser"
import type { UserSession } from "@/types/auth"

type AuthState = {
  accessToken: string | null
  userSession: UserSession | null
  setAccessToken: (accessToken: string | null) => void
  setUserSession: (userSession: UserSession | null) => void
  setAuthenticatedSession: (accessToken: string, userSession: UserSession) => void
  clearAuth: () => void
}

function readStoredUserSession() {
  if (typeof window === "undefined") {
    return null
  }

  const rawSession = window.localStorage.getItem(USER_SESSION_STORAGE_KEY)
  if (!rawSession) {
    return null
  }

  try {
    return JSON.parse(rawSession) as UserSession
  } catch {
    window.localStorage.removeItem(USER_SESSION_STORAGE_KEY)
    return null
  }
}

function persistUserSession(userSession: UserSession | null) {
  if (typeof window === "undefined") {
    return
  }

  if (userSession) {
    window.localStorage.setItem(USER_SESSION_STORAGE_KEY, JSON.stringify(userSession))
    return
  }

  window.localStorage.removeItem(USER_SESSION_STORAGE_KEY)
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  userSession: readStoredUserSession(),
  setAccessToken: (accessToken) => set({ accessToken }),
  setUserSession: (userSession) => {
    persistUserSession(userSession)
    set({ userSession })
  },
  setAuthenticatedSession: (accessToken, userSession) => {
    const previous = readStoredUserSession()
    if (previous && String(previous.userId) !== String(userSession.userId)) {
      void clearReminderBrowser().catch(() => {})
    }
    persistUserSession(userSession)
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("healthsense.pendingPaymentRequestId")
    }
    set({ accessToken, userSession })
  },
  clearAuth: () => {
    void clearReminderBrowser().catch(() => {})
    persistUserSession(null)
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("healthsense.pendingPaymentRequestId")
    }
    set({ accessToken: null, userSession: null })
  },
}))
