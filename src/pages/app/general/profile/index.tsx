import { useState, useEffect, useCallback } from "react"
import { AlertCircle, Calendar, Loader2, RotateCw, Stethoscope, User as UserIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"
import { useAuthStore } from "@/stores/auth-store"
import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { LifestyleStripBanner } from "@/components/illustrations/lifestyle"
import { Button } from "@/components/ui/button"

import { profileApi, consultationApi } from "@/services"
import type { UserResponse, ProfileUpdateRequest } from "@/types/profile"
import type { DoctorCareProfileResponse } from "@/types/consultation"
import { USER_ROLES } from "@/constants"
import { UnifiedProfileCard } from "@/pages/app/general/profile/components/unified-profile-card"
import { DoctorScheduleDialog } from "@/pages/app/management/doctor-consultations/components/doctor-schedule-dialog"

export default function ProfilePage() {
  const { t } = useTranslation("profile")
  const [user, setUser] = useState<UserResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Doctor Care Profile states
  const [careProfile, setCareProfile] = useState<DoctorCareProfileResponse | null>(null)
  const [isScheduleOpen, setIsScheduleOpen] = useState(false)

  // Auth Store bindings for real-time synchronization across Topbar & Sidebar
  const userSession = useAuthStore((state) => state.userSession)
  const setUserSession = useAuthStore((state) => state.setUserSession)

  const fetchDoctorProfile = useCallback(async () => {
    try {
      const res = await consultationApi.getMyDoctorCareProfile()
      setCareProfile(res.data)
    } catch {
      setCareProfile(null)
    }
  }, [])

  const fetchProfile = useCallback(async () => {
    try {
      const response = await profileApi.getMe()
      const userData: UserResponse = response.data || {}
      setUser(userData)
      setError(null)
      if (userData.role === USER_ROLES.DOCTOR) {
        void fetchDoctorProfile()
      }
      if (userSession && setUserSession && userData.avatarUrl !== userSession.avatarUrl) {
        setUserSession({
          ...userSession,
          avatarUrl: userData.avatarUrl,
        })
      }
    } catch (err: unknown) {
      const anyErr = err as { message?: string; response?: { data?: { message?: string } } }
      console.error("Failed to load profile data:", anyErr)
      setError(
        anyErr?.response?.data?.message ||
          anyErr?.message ||
          i18n.t("profile:page.loadErrorFallback")
      )
    } finally {
      setLoading(false)
    }
  }, [userSession, setUserSession, fetchDoctorProfile])

  useEffect(() => {
    let isMounted = true
    profileApi
      .getMe()
      .then((response) => {
        if (isMounted) {
          const userData: UserResponse = response.data || {}
          setUser(userData)
          setError(null)
          if (userSession && setUserSession && userData.avatarUrl !== userSession.avatarUrl) {
            setUserSession({
              ...userSession,
              avatarUrl: userData.avatarUrl,
            })
          }
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          const anyErr = err as { message?: string; response?: { data?: { message?: string } } }
          console.error("Failed to load profile data:", anyErr)
          setError(
            anyErr?.response?.data?.message ||
              anyErr?.message ||
              i18n.t("profile:page.loadErrorFallback")
          )
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })
    return () => {
      isMounted = false
    }
  }, [userSession, setUserSession])

  const handleRetry = () => {
    setLoading(true)
    setError(null)
    fetchProfile()
  }

  const handleAvatarUpdate = (newAvatarUrl: string) => {
    if (user) {
      setUser({ ...user, avatarUrl: newAvatarUrl })
    }
  }

  const handleSave = async (payload: ProfileUpdateRequest) => {
    setSaving(true)
    try {
      const response = await profileApi.updateMe(payload)
      const updatedUser: UserResponse = response.data || { ...user, ...payload }
      setUser(updatedUser)

      // Automatically sync updated display name across global Auth Store (Topbar/Sidebar update immediately without F5)
      if (userSession && setUserSession) {
        const nextFullName = updatedUser.displayName || updatedUser.fullName || payload.displayName || userSession.fullName
        setUserSession({
          ...userSession,
          fullName: nextFullName,
          email: updatedUser.email || userSession.email,
          role: updatedUser.role || userSession.role,
          avatarUrl: updatedUser.avatarUrl || userSession.avatarUrl,
        })
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Page>
      <PageHeader
        icon={<UserIcon className="w-5 h-5" />}
        title={t("page.title")}
      />

      <PageBody>
        <LifestyleStripBanner
          art="babyParentsLove"
          tone="lavender"
          eyebrow={t("common:lifestyle.banners.profile.eyebrow")}
          title={t("common:lifestyle.banners.profile.title")}
          description={t("common:lifestyle.banners.profile.description")}
        />

        {/* Loading Skeleton */}
        {loading && !user && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
            <div className="lg:col-span-4 h-96 rounded-2xl bg-muted border border-border/60 flex flex-col items-center justify-center p-6 text-muted-foreground/70">
              <Loader2 className="w-8 h-8 animate-spin mb-3 text-primary-600" />
              <span className="text-xs font-bold text-muted-foreground">{t("page.loading")}</span>
            </div>
            <div className="lg:col-span-8 h-96 rounded-2xl bg-muted border border-border/60" />
          </div>
        )}

        {/* Error Fallback with Inline Retry Button */}
        {error && !loading && !user && (
          <div className="p-6 rounded-2xl bg-danger-50/80 border border-danger-200 text-center max-w-lg mx-auto my-8">
            <AlertCircle className="w-10 h-10 text-danger-600 mx-auto mb-3" />
            <h3 className="text-base font-black text-foreground">{t("page.loadErrorTitle")}</h3>
            <p className="text-xs font-medium text-muted-foreground max-w-sm mx-auto mt-1 mb-5 leading-relaxed">
              {error}
            </p>
            <Button
              onClick={handleRetry}
              className="h-9 rounded-xl bg-danger-600 hover:bg-danger-700 text-white text-xs font-extrabold px-5 shadow-sm shadow-danger-500/20 flex items-center gap-2 mx-auto cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              <span>{t("page.retry")}</span>
            </Button>
          </div>
        )}

        {/* Loaded Content: Unified View/Edit Profile Card */}
        {!loading && user && (
          <div className="w-full space-y-6">
            {user.role === USER_ROLES.DOCTOR && (
              <div className="bg-white border border-border rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="h-11 w-11 rounded-xl bg-primary-50 border border-primary-100 flex items-center justify-center text-primary-600 shrink-0">
                    <Stethoscope className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-foreground">
                        {t("doctor.title")}
                      </h3>
                      {careProfile ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-success-50 text-success-700 border border-success-200">
                          {t("doctor.activated")}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning-50 text-warning-700 border border-warning-200">
                          {t("doctor.notInitialized")}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {careProfile
                        ? t("doctor.summary", {
                            specialty: careProfile.specialty,
                            count: careProfile.availability?.weekly?.length || 0,
                            timezone: careProfile.timezone || "Asia/Ho_Chi_Minh",
                          })
                        : t("doctor.notConfigured")}
                    </p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsScheduleOpen(true)}
                  className="text-xs font-semibold shrink-0 cursor-pointer border-primary-200 text-primary-700 hover:bg-primary-50"
                >
                  <Calendar className="w-3.5 h-3.5 mr-1.5 text-primary-600" />
                  <span>{t("doctor.updateSchedule")}</span>
                </Button>
              </div>
            )}

            <UnifiedProfileCard user={user} onSave={handleSave} onAvatarUpdate={handleAvatarUpdate} loading={saving} />
          </div>
        )}

        {user?.role === USER_ROLES.DOCTOR && (
          <DoctorScheduleDialog
            isOpen={isScheduleOpen}
            onClose={() => setIsScheduleOpen(false)}
            currentProfile={careProfile}
            onSuccess={() => {
              void fetchDoctorProfile()
            }}
          />
        )}
      </PageBody>
    </Page>
  )
}
