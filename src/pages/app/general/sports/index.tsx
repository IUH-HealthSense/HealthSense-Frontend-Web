import {
  Activity,
  Bluetooth,
  Download,
  ExternalLink,
  Footprints,
  HeartPulse,
  MapPin,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { HsSportsRunIcon } from "@/components/icons/health-icons"
import { LIFESTYLE_ART, type LifestyleArtKey } from "@/components/illustrations/lifestyle"
import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { Button } from "@/components/ui/button"

const MOBILE_RELEASES_URL = "https://github.com/HealthSense-IUH/HeathSense-Frontend-Mobile/releases"

const SPORTS_FEATURES: ReadonlyArray<{
  key: "steps" | "gps" | "heartRate" | "catalog" | "recovery" | "sync"
  art: LifestyleArtKey
  icon: typeof Footprints
  bar: string
  artBg: string
  pill: string
  border: string
  iconTone: string
}> = [
  {
    key: "steps",
    art: "friendsJogging",
    icon: Footprints,
    bar: "from-cyan-500 to-success-400",
    artBg: "bg-cyan-50/75",
    pill: "border-cyan-200 bg-cyan-50 text-cyan-700",
    border: "border-cyan-200/80",
    iconTone: "bg-cyan-50 text-cyan-700",
  },
  {
    key: "gps",
    art: "communityRun",
    icon: MapPin,
    bar: "from-success-500 to-cyan-400",
    artBg: "bg-success-50/75",
    pill: "border-success-200 bg-success-50 text-success-700",
    border: "border-success-200/80",
    iconTone: "bg-success-50 text-success-700",
  },
  {
    key: "heartRate",
    art: "familyCycling",
    icon: HeartPulse,
    bar: "from-danger-400 to-warning-400",
    artBg: "bg-danger-50/75",
    pill: "border-danger-200 bg-danger-50 text-danger-700",
    border: "border-danger-200/80",
    iconTone: "bg-danger-50 text-danger-600",
  },
  {
    key: "catalog",
    art: "kidsActive",
    icon: Activity,
    bar: "from-warning-400 to-danger-400",
    artBg: "bg-warning-50/80",
    pill: "border-warning-200 bg-warning-50 text-warning-700",
    border: "border-warning-200/80",
    iconTone: "bg-warning-50 text-warning-700",
  },
  {
    key: "recovery",
    art: "friendsYoga",
    icon: ShieldCheck,
    bar: "from-lavender-500 to-primary-400",
    artBg: "bg-lavender-50/75",
    pill: "border-lavender-200 bg-lavender-50 text-lavender-700",
    border: "border-lavender-200/80",
    iconTone: "bg-lavender-50 text-lavender-700",
  },
  {
    key: "sync",
    art: "familyPark",
    icon: Sparkles,
    bar: "from-primary-500 to-cyan-400",
    artBg: "bg-primary-50/75",
    pill: "border-primary-200 bg-primary-50 text-primary-700",
    border: "border-primary-200/80",
    iconTone: "bg-primary-50 text-primary-700",
  },
]

const QUICK_STEPS: ReadonlyArray<{
  key: "install" | "pair" | "train"
  icon: typeof Smartphone
  bg: string
  border: string
  badgeBg: string
}> = [
  {
    key: "install",
    icon: Smartphone,
    bg: "from-[#ddf7eb] to-[#eefbf5]",
    border: "border-success-200/90",
    badgeBg: "bg-success-600",
  },
  {
    key: "pair",
    icon: Bluetooth,
    bg: "from-[#dfeeff] to-[#eff6ff]",
    border: "border-primary-200/90",
    badgeBg: "bg-primary-600",
  },
  {
    key: "train",
    icon: HeartPulse,
    bg: "from-[#ffe6e1] to-[#fff3f0]",
    border: "border-danger-200/90",
    badgeBg: "bg-danger-500",
  },
]

/** Trang giới thiệu Thể thao & Ứng dụng HealthSense Mobile: QR + nút tải nổi bật ở giữa trên cùng và lưới tính năng minh họa. */
export default function SportsShowcasePage() {
  const { t } = useTranslation("common")

  return (
    <Page>
      <PageHeader
        icon={<HsSportsRunIcon className="h-5 w-5" />}
        title={t("sportsPage.title")}
      />

      <PageBody className="gap-6 pb-8">
        {/* Top-Center Hero: QR code + nút tải bản phát hành Mobile ở chính giữa trên cùng */}
        <section className="relative overflow-hidden rounded-3xl border border-success-200/85 bg-gradient-to-br from-success-50 via-white to-warning-50/85 px-6 py-8 shadow-card sm:px-10 sm:py-10">
          <div
            className="pointer-events-none absolute -left-16 -top-16 h-60 w-60 rounded-full bg-success-200/45 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-warning-200/45 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[220px_1fr_220px]">
            {/* Left Framed Illustration */}
            <div className="hidden -rotate-3 overflow-hidden rounded-3xl border-2 border-success-200/80 bg-white p-2 shadow-lg lg:block">
              <img
                src={LIFESTYLE_ART.communityRun}
                alt={t("sportsPage.heroTitle")}
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
            </div>

            {/* Center QR + Download CTA */}
            <div className="mx-auto flex max-w-xl flex-col items-center text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-success-200 bg-white/90 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-success-700 shadow-2xs">
                <Smartphone className="h-3.5 w-3.5" />
                {t("sportsPage.badge")}
              </span>

              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {t("sportsPage.heroTitle")}
              </h2>
              <p className="mt-2 max-w-lg text-xs leading-relaxed text-slate-600 sm:text-sm">
                {t("sportsPage.heroSubtitle")}
              </p>

              {/* Scannable QR Card */}
              <div className="mt-5 flex flex-col items-center rounded-3xl border-2 border-primary-200/80 bg-white p-4 shadow-md">
                <img
                  src="/qr-mobile-releases.svg"
                  alt={t("sportsPage.qrCaption")}
                  className="h-44 w-44 rounded-xl sm:h-48 sm:w-48"
                />
                <span className="mt-2 text-xs font-bold text-slate-700">
                  {t("sportsPage.qrCaption")}
                </span>
              </div>

              {/* Download & Releases Buttons */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full bg-gradient-brand px-6 text-sm font-bold text-white shadow-md shadow-success-600/25 hover:opacity-95"
                >
                  <a href={MOBILE_RELEASES_URL} target="_blank" rel="noopener noreferrer">
                    <Download className="h-4 w-4" />
                    <span>{t("sportsPage.downloadCta")}</span>
                  </a>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-11 rounded-full border-slate-200 bg-white/95 px-5 text-sm font-semibold text-slate-700 hover:border-primary-200 hover:bg-primary-50/70"
                >
                  <a href={MOBILE_RELEASES_URL} target="_blank" rel="noopener noreferrer">
                    <span>{t("sportsPage.openGithub")}</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>

            {/* Right Framed Illustration */}
            <div className="hidden rotate-3 overflow-hidden rounded-3xl border-2 border-warning-200/80 bg-white p-2 shadow-lg lg:block">
              <img
                src={LIFESTYLE_ART.familyCycling}
                alt={t("sportsPage.features.heartRate.title")}
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </section>

        {/* Feature Cards Grid */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            {t("sportsPage.featuresHeading")}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {SPORTS_FEATURES.map(({ key, art, icon: Icon, bar, artBg, pill, border, iconTone }) => (
              <article
                key={key}
                className={`group flex flex-col overflow-hidden rounded-3xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${border}`}
              >
                <div className={`h-1.5 w-full bg-gradient-to-r ${bar}`} aria-hidden="true" />
                <div className={`p-3.5 pb-2 ${artBg}`}>
                  <div className="overflow-hidden rounded-2xl border border-white bg-white p-1 shadow-2xs">
                    <img
                      src={LIFESTYLE_ART[art]}
                      alt={t(`sportsPage.features.${key}.title`)}
                      loading="lazy"
                      className="aspect-[16/10] w-full rounded-xl object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${pill}`}>
                      {t(`sportsPage.features.${key}.badge`)}
                    </span>
                    <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconTone}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold tracking-tight text-slate-900">
                    {t(`sportsPage.features.${key}.title`)}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {t(`sportsPage.features.${key}.description`)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 3-Step Quick Start */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            {t("sportsPage.stepsHeading")}
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {QUICK_STEPS.map(({ key, icon: Icon, bg, border, badgeBg }, index) => (
              <div
                key={key}
                className={`flex items-start gap-3.5 rounded-3xl border bg-gradient-to-br p-5 shadow-card ${bg} ${border}`}
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${badgeBg}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    0{index + 1}
                  </span>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {t(`sportsPage.quickSteps.${key}.title`)}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {t(`sportsPage.quickSteps.${key}.description`)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </PageBody>
    </Page>
  )
}
