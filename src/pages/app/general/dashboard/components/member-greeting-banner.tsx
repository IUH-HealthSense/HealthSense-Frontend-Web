import { useMemo } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"

import { CaraMascot } from "@/components/assistant/cara-mascot"
import { HsConsultationChatIcon, HsFamilyHeartIcon, HsHeartPulseIcon } from "@/components/icons/health-icons"
import { EcgLine } from "@/components/illustrations"
import { LIFESTYLE_ART } from "@/components/illustrations/lifestyle"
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
            bg: "from-success-50 via-white to-warning-50/90 border-success-200/80",
            orb1: "bg-success-200/50",
            orb2: "bg-warning-200/45",
            pill: "border-success-200 bg-white/90 text-success-700",
            nameText: "text-success-700",
            primaryBtn: "bg-success-600 hover:bg-success-700 text-white shadow-success-600/20",
            artBorder: "border-success-200/80",
            ecgText: "text-success-400/25",
          }
        : slot === "afternoon"
          ? {
              main: LIFESTYLE_ART.kidsActive,
              side: LIFESTYLE_ART.friendsJogging,
              bg: "from-primary-50 via-white to-cyan-50/90 border-primary-200/80",
              orb1: "bg-primary-200/45",
              orb2: "bg-cyan-200/45",
              pill: "border-primary-200 bg-white/90 text-primary-700",
              nameText: "text-primary-700",
              primaryBtn: "bg-primary-600 hover:bg-primary-700 text-white shadow-primary-600/20",
              artBorder: "border-primary-200/80",
              ecgText: "text-primary-400/25",
            }
          : {
              main: LIFESTYLE_ART.familySleepPeace,
              side: LIFESTYLE_ART.familyMeal,
              bg: "from-lavender-50 via-white to-primary-50/80 border-lavender-200/80",
              orb1: "bg-lavender-200/45",
              orb2: "bg-primary-200/40",
              pill: "border-lavender-200 bg-white/90 text-lavender-700",
              nameText: "text-lavender-700",
              primaryBtn: "bg-lavender-600 hover:bg-lavender-700 text-white shadow-lavender-500/20",
              artBorder: "border-lavender-200/80",
              ecgText: "text-lavender-400/25",
            }
    return {
      text: t(`greeting.${slot}.text`),
      subtext: t(`greeting.${slot}.subtext`),
      theme,
    }
  }, [t])

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br ${greeting.theme.bg} p-5 shadow-card sm:p-6 lg:px-7`}
    >
      <div
        className={`pointer-events-none absolute -right-12 -top-16 h-60 w-60 rounded-full ${greeting.theme.orb1} blur-3xl`}
        aria-hidden="true"
      />
      <div
        className={`pointer-events-none absolute bottom-0 left-1/3 h-40 w-72 rounded-full ${greeting.theme.orb2} blur-3xl`}
        aria-hidden="true"
      />
      <div className={`pointer-events-none absolute inset-x-0 bottom-1 ${greeting.theme.ecgText}`} aria-hidden="true">
        <EcgLine className="h-12" animated />
      </div>

      <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-center">
        <div className="min-w-0 space-y-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold tracking-wide shadow-2xs ${greeting.theme.pill}`}
          >
            <HsFamilyHeartIcon className="h-4 w-4 text-danger-500" />
            {t("dashboard.description")}
          </span>
          <h2 className="flex flex-wrap items-baseline gap-x-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            <span>{greeting.text},</span>
            <span className={greeting.theme.nameText}>{displayName}</span>
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-slate-600">{greeting.subtext}</p>
          <div className="flex flex-wrap gap-2.5 pt-1.5">
            <Link
              to="/app/general/afib-history"
              className={`inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-bold shadow-md transition-all hover:-translate-y-0.5 ${greeting.theme.primaryBtn}`}
            >
              <HsHeartPulseIcon className="h-4 w-4 text-white" />
              {t("greeting.cta.history")}
            </Link>
            <Link
              to="/app/general/consultations"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-4 text-xs font-bold text-slate-800 shadow-2xs transition-all hover:border-primary-200 hover:bg-primary-50/70"
            >
              <HsConsultationChatIcon className="h-4 w-4 text-primary-600" />
              {t("greeting.cta.consult")}
            </Link>
          </div>
        </div>

        {/* Bộ tranh minh hoạ gia đình ấm áp + Cara mascot ở phía phải banner */}
        <div className="relative hidden shrink-0 items-center md:flex">
          <div
            className={`hidden -mr-5 -rotate-3 overflow-hidden rounded-2xl border-2 bg-white p-1.5 shadow-lg lg:block ${greeting.theme.artBorder}`}
          >
            <img
              src={greeting.theme.side}
              alt={t("common:lifestyle.dashboardTitle")}
              className="h-24 w-32 rounded-xl object-cover xl:h-28 xl:w-36"
            />
          </div>
          <div
            className={`relative z-10 rotate-1 overflow-hidden rounded-2xl border-2 bg-white p-1.5 shadow-xl ${greeting.theme.artBorder}`}
          >
            <img
              src={greeting.theme.main}
              alt={t("common:lifestyle.dashboardTitle")}
              className="h-28 w-36 rounded-xl object-cover lg:h-32 lg:w-44"
            />
          </div>
          <div className="relative z-20 -ml-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-white bg-white/95 shadow-lg ring-1 ring-success-200/70">
            <CaraMascot size={50} />
          </div>
        </div>
      </div>
    </div>
  )
}
