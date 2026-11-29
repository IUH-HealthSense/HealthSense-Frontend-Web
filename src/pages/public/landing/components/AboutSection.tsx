import { useTranslation } from "react-i18next"

import {
  HsBellHeartIcon,
  HsDoctorStethoscopeIcon,
  HsWatchBandIcon,
} from "@/components/icons/health-icons"

/** Giới thiệu ngắn gọn + 3 bước hoạt động (gộp gọn không trùng lặp ý). */
export function AboutSection() {
  const { t } = useTranslation("landing")
  const steps = [
    {
      key: "wear",
      icon: HsWatchBandIcon,
      tone: "bg-primary-50 text-primary-600 ring-1 ring-primary-200/80",
      badge: "01",
    },
    {
      key: "watch",
      icon: HsBellHeartIcon,
      tone: "bg-danger-50 text-danger-600 ring-1 ring-danger-200/80",
      badge: "02",
    },
    {
      key: "care",
      icon: HsDoctorStethoscopeIcon,
      tone: "bg-success-50 text-success-600 ring-1 ring-success-200/80",
      badge: "03",
    },
  ] as const

  return (
    <section className="relative w-full px-4 py-16 sm:px-8 sm:py-20 lg:px-14">
      <div className="mx-auto w-full max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-primary-700">
            {t("about.eyebrow")}
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            {t("about.title")}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            {t("about.summary")}
          </p>
        </div>

        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(({ key, icon: Icon, tone, badge }) => (
            <li
              key={key}
              className="relative flex flex-col rounded-3xl border border-slate-200/90 bg-white p-6 shadow-card transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lg"
            >
              <div className="flex items-center justify-between">
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${tone}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-black tracking-widest text-slate-300 tabular-nums">
                  {badge}
                </span>
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900">
                {t(`how.steps.${key}.title`)}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {t(`how.steps.${key}.description`)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
