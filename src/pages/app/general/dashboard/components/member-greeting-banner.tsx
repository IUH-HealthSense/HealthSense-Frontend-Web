import { useMemo } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"

import { CaraMascot } from "@/components/assistant/cara-mascot"
import { HsConsultationChatIcon, HsHeartPulseIcon } from "@/components/icons/health-icons"
import { EcgLine } from "@/components/illustrations"
import { LIFESTYLE_ART } from "@/components/illustrations/lifestyle-art"
import { useAuthStore } from "@/stores/auth-store"

/** Băng-rôn chào theo giờ trong ngày: nền pastel sáng hài hòa tranh minh họa gia đình, điện tim nhẹ và Cara. */
export function MemberGreetingBanner() {
  const { t } = useTranslation("health")
  const userSession = useAuthStore((state) => state.userSession)

  const displayName = useMemo(() => {
    if (userSession?.fullName?.trim()) return userSession.fullName.trim()
    if (userSession?.email) return userSession.email.split("@")[0]
    return t("greeting.fallbackName")
  }, [userSession, t])

  const greeting = useMemo(() => {
    const hour = new Date().getHours()
    const slot = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 18 ? "afternoon" : "evening"
    const theme =
      slot === "morning"
        ? {
            main: LIFESTYLE_ART.familyPark,
            side: LIFESTYLE_ART.seniorsMorning,
            nameText: "text-success-700",
            primaryBtn: "bg-primary-600 hover:bg-primary-700 text-white shadow-primary-600/20",
          }
        : slot === "afternoon"
          ? {
              main: LIFESTYLE_ART.kidsActive,
              side: LIFESTYLE_ART.friendsJogging,
              nameText: "text-primary-700",
              primaryBtn: "bg-primary-600 hover:bg-primary-700 text-white shadow-primary-600/20",
            }
          : {
              main: LIFESTYLE_ART.familySleepPeace,
              side: LIFESTYLE_ART.familyMeal,
              nameText: "text-primary-700",
              primaryBtn: "bg-primary-600 hover:bg-primary-700 text-white shadow-primary-600/20",
            }
    return {
      text: t(`greeting.${slot}.text`),
      subtext: t(`greeting.${slot}.subtext`),
      theme,
    }
  }, [t])

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-card sm:p-6 lg:px-7"
    >
      <div className="pointer-events-none absolute inset-x-0 bottom-1 text-slate-200/70" aria-hidden="true">
        <EcgLine className="h-12" animated />
      </div>

      <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-center">
        <div className="min-w-0 space-y-2">
          <h2 className="flex flex-wrap items-baseline gap-x-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            <span>{greeting.text},</span>
            <span className={greeting.theme.nameText}>{displayName}</span>
          </h2>
          <p className="max-w-xl line-clamp-1 text-sm text-slate-600">{greeting.subtext}</p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              to="/app/general/afib-history"
              className={`inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-bold shadow-sm transition-[transform,opacity] hover:-translate-y-0.5 ${greeting.theme.primaryBtn}`}
            >
              <HsHeartPulseIcon className="h-4 w-4 text-white" />
              {t("greeting.cta.history")}
            </Link>
            <Link
              to="/app/general/consultations"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-primary-200 hover:bg-slate-50"
            >
              <HsConsultationChatIcon className="h-4 w-4 text-primary-600" />
              {t("greeting.cta.consult")}
            </Link>
          </div>
        </div>

        {/* Bộ tranh minh hoạ gia đình ấm áp + Cara mascot ở phía phải banner */}
        <div className="relative hidden shrink-0 items-center md:flex">
          <div
            className="hidden -mr-5 -rotate-3 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-md lg:block"
          >
            <img
              src={greeting.theme.side}
              alt={t("common:lifestyle.dashboardTitle")}
              className="h-24 w-32 rounded-xl object-cover xl:h-28 xl:w-36"
            />
          </div>
          <div
            className="relative z-10 rotate-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-lg"
          >
            <img
              src={greeting.theme.main}
              alt={t("common:lifestyle.dashboardTitle")}
              className="h-28 w-36 rounded-xl object-cover lg:h-32 lg:w-44"
            />
          </div>
          <div className="relative z-20 -ml-4 flex h-16 w-16 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md">
            <CaraMascot size={50} />
          </div>
        </div>
      </div>
    </div>
  )
}
