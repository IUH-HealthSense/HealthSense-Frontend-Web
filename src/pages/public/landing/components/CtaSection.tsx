import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { ArrowUpRight } from "lucide-react"

import { EcgLine } from "@/components/illustrations"
import { LIFESTYLE_ART } from "@/components/illustrations/lifestyle"

/** Lời mời cuối trang: nền pastel sáng hài hòa tranh minh họa, hai khung ảnh gia đình hai bên, một nút rõ ràng. */
export function CtaSection({ signedIn, dashboardTo }: { signedIn: boolean; dashboardTo: string }) {
  const { t } = useTranslation("landing")
  return (
    <section className="relative w-full px-4 pb-20 pt-4 sm:px-8 lg:px-14">
      <div className="relative mx-auto w-full max-w-6xl overflow-hidden rounded-3xl border border-success-200/80 bg-gradient-to-br from-success-50 via-white to-warning-50/90 px-8 py-14 text-center text-slate-900 shadow-card sm:px-12">
        <div
          className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-success-200/45 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-10 h-56 w-72 rounded-full bg-danger-200/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-3 text-success-500/20" aria-hidden="true">
          <EcgLine className="h-14" animated />
        </div>
        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[190px_1fr_190px]">
          <div className="hidden -rotate-3 overflow-hidden rounded-2xl border-2 border-success-200/80 bg-white p-1.5 shadow-lg lg:block">
            <img
              src={LIFESTYLE_ART.familyPicnic}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
          </div>

          <div className="mx-auto max-w-2xl">
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{t("cta.title")}</h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">{t("cta.subtitle")}</p>
            <Link
              to={signedIn ? dashboardTo : "/register"}
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-gradient-brand px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-success-600/25 transition-all hover:opacity-95 hover:-translate-y-0.5"
            >
              {signedIn ? t("cta.buttonSignedIn") : t("cta.button")}
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="hidden rotate-3 overflow-hidden rounded-2xl border-2 border-warning-200/80 bg-white p-1.5 shadow-lg lg:block">
            <img
              src={LIFESTYLE_ART.grandparentsGrandkids}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
          </div>
        </div>
      </div>
    </section>
  )
}
