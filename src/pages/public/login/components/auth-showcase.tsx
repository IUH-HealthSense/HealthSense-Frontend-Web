import { useTranslation } from "react-i18next"

import { CaraMascot } from "@/components/assistant/cara-mascot"
import { HsBellHeartIcon, HsDoctorStethoscopeIcon, HsHeartPulseIcon } from "@/components/icons/health-icons"
import { EcgLine } from "@/components/illustrations"
import { LIFESTYLE_ART } from "@/components/illustrations/lifestyle-art"

/**
 * Bảng giới thiệu bên trái trang đăng nhập (chỉ hiện từ màn hình lg): nền pastel sáng hài hòa tranh minh họa,
 * bộ ảnh gia đình ấm áp, ba điểm mạnh với icon HealthSense riêng và mascot Cara.
 */
export function AuthShowcase() {
  const { t } = useTranslation("auth")
  const points = [
    { icon: HsHeartPulseIcon, key: "monitor", tone: "bg-danger-50 text-danger-600 ring-danger-200/80" },
    { icon: HsBellHeartIcon, key: "alert", tone: "bg-warning-50 text-warning-700 ring-warning-200/80" },
    { icon: HsDoctorStethoscopeIcon, key: "doctor", tone: "bg-primary-50 text-primary-600 ring-primary-200/80" },
  ] as const

  return (
    <aside className="relative hidden overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white p-10 text-slate-900 shadow-card lg:flex lg:min-h-[640px] lg:flex-col lg:justify-between">
      <div className="pointer-events-none absolute inset-x-0 bottom-24 text-slate-200/70" aria-hidden="true">
        <EcgLine className="h-14" animated />
      </div>

      <div className="relative z-10 space-y-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 text-xs font-bold tracking-wide text-primary-700">
          <span className="h-2 w-2 rounded-full bg-primary-500" />
          {t("showcase.eyebrow")}
        </span>
        <h2 className="max-w-md text-3xl font-extrabold leading-tight tracking-tight text-slate-900 xl:text-4xl">
          {t("showcase.title")}
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-slate-600">{t("showcase.subtitle")}</p>
        <ul className="space-y-3 pt-2">
          {points.map(({ icon: Icon, key, tone }) => (
            <li
              key={key}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3"
            >
              <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ${tone}`}>
                <Icon className="h-4 w-4" />
              </span>
              <span className="text-sm font-medium leading-relaxed text-slate-700">{t(`showcase.points.${key}`)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative z-10 mt-8 flex items-end justify-between gap-4">
        <div className="flex items-center">
          <div className="w-48 -rotate-2 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-md xl:w-56">
            <img
              src={LIFESTYLE_ART.familyPark}
              alt="HealthSense family"
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
          </div>
          <div className="-ml-8 mt-6 hidden w-36 rotate-3 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1 shadow-md xl:block">
            <img
              src={LIFESTYLE_ART.grandparentsGrandkids}
              alt="HealthSense grandparents and grandchildren"
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm">
          <CaraMascot size={44} />
          <div className="text-xs">
            <p className="font-extrabold text-slate-900">Cara</p>
            <p className="text-slate-600">{t("showcase.note")}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
