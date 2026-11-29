import { ArrowUpRight, CheckCircle2, Smartphone } from "lucide-react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"

import {
  HsBellHeartIcon,
  HsConsultationChatIcon,
  HsNutritionBowlIcon,
  HsSportsRunIcon,
} from "@/components/icons/health-icons"
import { LIFESTYLE_ART, type LifestyleArtKey } from "@/components/illustrations/lifestyle"

const MOBILE_RELEASES_URL = "https://github.com/HealthSense-IUH/HeathSense-Frontend-Mobile/releases"

interface FeatureBlockConfig {
  id: "fall-detection" | "workout" | "nutrition" | "consultation"
  i18nKey: "fallDetection" | "workout" | "nutrition" | "consultation"
  icon: typeof HsBellHeartIcon
  art: LifestyleArtKey
  accentArt?: LifestyleArtKey
  reverse?: boolean
  sectionBg: string
  pillClass: string
  iconClass: string
  checkClass: string
  artGlow: string
  artFrame: string
  highlightKeys: readonly [string, string, string]
  badgeMetricKey: string
  showMobileCta?: boolean
}

const FEATURE_BLOCKS: readonly FeatureBlockConfig[] = [
  {
    id: "fall-detection",
    i18nKey: "fallDetection",
    icon: HsBellHeartIcon,
    art: "fallDetectionSos",
    reverse: false,
    sectionBg: "bg-white/80",
    pillClass: "border-danger-200 bg-danger-50 text-danger-700",
    iconClass: "text-danger-600",
    checkClass: "text-danger-500",
    artGlow: "from-danger-400/20 via-warning-300/15 to-primary-300/15",
    artFrame: "border-danger-200/80 bg-danger-50/45",
    highlightKeys: ["sensor", "countdown", "alert"],
    badgeMetricKey: "metric",
  },
  {
    id: "workout",
    i18nKey: "workout",
    icon: HsSportsRunIcon,
    art: "friendsJogging",
    accentArt: "familyCycling",
    reverse: true,
    sectionBg: "bg-transparent",
    pillClass: "border-cyan-200 bg-cyan-50 text-cyan-700",
    iconClass: "text-cyan-600",
    checkClass: "text-cyan-600",
    artGlow: "from-cyan-400/20 via-success-300/15 to-primary-300/15",
    artFrame: "border-cyan-200/80 bg-cyan-50/45",
    highlightKeys: ["steps", "exercises", "heartZone"],
    badgeMetricKey: "metric",
    showMobileCta: true,
  },
  {
    id: "nutrition",
    i18nKey: "nutrition",
    icon: HsNutritionBowlIcon,
    art: "familyMeal",
    reverse: false,
    sectionBg: "bg-white/80",
    pillClass: "border-success-200 bg-success-50 text-success-700",
    iconClass: "text-success-600",
    checkClass: "text-success-600",
    artGlow: "from-success-400/20 via-warning-300/15 to-cyan-300/15",
    artFrame: "border-success-200/80 bg-success-50/45",
    highlightKeys: ["catalog", "afibRating", "aiScan"],
    badgeMetricKey: "metric",
  },
  {
    id: "consultation",
    i18nKey: "consultation",
    icon: HsConsultationChatIcon,
    art: "doctorFamilyCare",
    accentArt: "doctorTeamCare",
    reverse: true,
    sectionBg: "bg-transparent",
    pillClass: "border-lavender-200 bg-lavender-50 text-lavender-700",
    iconClass: "text-lavender-600",
    checkClass: "text-lavender-600",
    artGlow: "from-lavender-400/20 via-primary-300/15 to-cyan-300/15",
    artFrame: "border-lavender-200/80 bg-lavender-50/45",
    highlightKeys: ["queue", "records", "prescription"],
    badgeMetricKey: "metric",
  },
] as const

/** Bốn section tính năng cốt lõi với tranh minh họa riêng: Té ngã SOS, Luyện tập, Dinh dưỡng, Tư vấn bác sĩ. */
export function FeatureShowcaseSections({ signedIn }: { signedIn: boolean }) {
  const { t } = useTranslation("landing")

  return (
    <>
      {FEATURE_BLOCKS.map((block) => {
        const Icon = block.icon
        return (
          <section
            key={block.id}
            id={block.id}
            className={`relative w-full scroll-mt-20 px-4 py-16 sm:scroll-mt-24 sm:px-8 sm:py-20 lg:px-14 ${block.sectionBg}`}
          >
            <div className="mx-auto grid w-full max-w-7xl items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Illustration column */}
              <div
                className={`relative mx-auto w-full max-w-xl lg:col-span-6 ${
                  block.reverse ? "lg:order-2" : "lg:order-1"
                }`}
              >
                <div
                  className={`pointer-events-none absolute -inset-3 rounded-[2rem] bg-gradient-to-tr blur-2xl ${block.artGlow}`}
                  aria-hidden="true"
                />
                <div className={`relative overflow-hidden rounded-[2rem] border p-3 shadow-lg ${block.artFrame}`}>
                  <div className="overflow-hidden rounded-[1.4rem] bg-white p-2 shadow-2xs">
                    <img
                      src={LIFESTYLE_ART[block.art]}
                      alt={t(`showcase.${block.i18nKey}.title`)}
                      loading="lazy"
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                    />
                  </div>
                </div>

                {block.accentArt && (
                  <div
                    className={`hidden sm:block absolute -bottom-5 ${
                      block.reverse ? "-left-5 -rotate-2" : "-right-5 rotate-2"
                    } w-40 overflow-hidden rounded-2xl border-2 border-white bg-white p-1.5 shadow-xl ring-1 ring-slate-200/80`}
                  >
                    <img
                      src={LIFESTYLE_ART[block.accentArt]}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="aspect-[4/3] w-full rounded-xl object-cover"
                    />
                  </div>
                )}
              </div>

              {/* Copy column */}
              <div className={`lg:col-span-6 ${block.reverse ? "lg:order-1" : "lg:order-2"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${block.pillClass}`}
                  >
                    <Icon className={`h-4 w-4 ${block.iconClass}`} />
                    {t(`showcase.${block.i18nKey}.eyebrow`)}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-2xs">
                    {t(`showcase.${block.i18nKey}.${block.badgeMetricKey}`)}
                  </span>
                </div>

                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                  {t(`showcase.${block.i18nKey}.title`)}
                </h2>
                <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600">
                  {t(`showcase.${block.i18nKey}.subtitle`)}
                </p>

                <ul className="mt-6 space-y-3">
                  {block.highlightKeys.map((hKey) => (
                    <li
                      key={hKey}
                      className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-2xs"
                    >
                      <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${block.checkClass}`} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {t(`showcase.${block.i18nKey}.points.${hKey}.title`)}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {t(`showcase.${block.i18nKey}.points.${hKey}.description`)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                {block.showMobileCta && (
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href={MOBILE_RELEASES_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-brand px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-primary-600/20 transition hover:opacity-95 sm:text-sm"
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>{t("showcase.workout.downloadApp")}</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                    {signedIn && (
                      <Link
                        to="/app/general/sports"
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-primary-200 hover:bg-primary-50/70 hover:text-primary-700 sm:text-sm"
                      >
                        <span>{t("showcase.workout.openSportsPage")}</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </>
  )
}
