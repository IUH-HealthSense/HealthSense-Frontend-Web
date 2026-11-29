import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowUpRight } from "lucide-react"

import { cn } from "@/lib/utils"

export const LIFESTYLE_ART = {
  familyPark: "/illustrations/family-park.jpg",
  friendsJogging: "/illustrations/friends-jogging.jpg",
  familyMeal: "/illustrations/family-meal.jpg",
  kidsActive: "/illustrations/kids-active.jpg",
  doctorFamilyCare: "/illustrations/doctor-family-care.jpg",
  seniorsMorning: "/illustrations/seniors-morning.jpg",
  familyPicnic: "/illustrations/family-picnic.jpg",
  friendsYoga: "/illustrations/friends-yoga.jpg",
  grandparentsGrandkids: "/illustrations/grandparents-grandkids.jpg",
  familySleepPeace: "/illustrations/family-sleep-peace.jpg",
  communityRun: "/illustrations/community-run.jpg",
  doctorTeamCare: "/illustrations/doctor-team-care.jpg",
  familyCycling: "/illustrations/family-cycling.jpg",
  familyGardening: "/illustrations/family-gardening.jpg",
  babyParentsLove: "/illustrations/baby-parents-love.jpg",
  friendsParkTea: "/illustrations/friends-park-tea.jpg",
  fallDetectionSos: "/illustrations/fall-detection-sos.jpg",
} as const

export type LifestyleArtKey = keyof typeof LIFESTYLE_ART

const TONE_MAP = {
  primary: {
    bar: "from-primary-500 to-cyan-400",
    pill: "border-primary-200 bg-primary-50 text-primary-700",
    tint: "from-primary-50/85 via-white to-cyan-50/60 border-primary-200/80",
    artBg: "bg-primary-50/70",
    artBorder: "border-primary-200/70",
    ctaText: "text-primary-700 group-hover:text-primary-800",
  },
  success: {
    bar: "from-success-500 to-cyan-400",
    pill: "border-success-200 bg-success-50 text-success-700",
    tint: "from-success-50/85 via-white to-warning-50/40 border-success-200/80",
    artBg: "bg-success-50/75",
    artBorder: "border-success-200/70",
    ctaText: "text-success-700 group-hover:text-success-800",
  },
  cyan: {
    bar: "from-cyan-500 to-success-400",
    pill: "border-cyan-200 bg-cyan-50 text-cyan-700",
    tint: "from-cyan-50/85 via-white to-primary-50/50 border-cyan-200/80",
    artBg: "bg-cyan-50/75",
    artBorder: "border-cyan-200/70",
    ctaText: "text-cyan-700 group-hover:text-cyan-800",
  },
  warning: {
    bar: "from-warning-400 to-danger-400",
    pill: "border-warning-200 bg-warning-50 text-warning-700",
    tint: "from-warning-50/90 via-white to-danger-50/45 border-warning-200/85",
    artBg: "bg-warning-50/80",
    artBorder: "border-warning-200/75",
    ctaText: "text-warning-700 group-hover:text-warning-800",
  },
  danger: {
    bar: "from-danger-400 to-warning-400",
    pill: "border-danger-200 bg-danger-50 text-danger-700",
    tint: "from-danger-50/80 via-white to-warning-50/50 border-danger-200/80",
    artBg: "bg-danger-50/75",
    artBorder: "border-danger-200/70",
    ctaText: "text-danger-700 group-hover:text-danger-800",
  },
  lavender: {
    bar: "from-lavender-500 to-primary-400",
    pill: "border-lavender-200 bg-lavender-50 text-lavender-700",
    tint: "from-lavender-50/85 via-white to-primary-50/50 border-lavender-200/80",
    artBg: "bg-lavender-50/75",
    artBorder: "border-lavender-200/70",
    ctaText: "text-lavender-700 group-hover:text-lavender-600",
  },
} as const

export type LifestyleTone = keyof typeof TONE_MAP

interface LifestyleStripBannerProps {
  art: LifestyleArtKey
  eyebrow: string
  title: string
  description: string
  tone?: LifestyleTone
  action?: ReactNode
  className?: string
}

/** Banner minh hoạ nhịp sống khoẻ đồng bộ bảng màu tranh: nền pastel sáng, khung tranh nổi bật ở mọi kích cỡ màn hình. */
export function LifestyleStripBanner({
  art,
  eyebrow,
  title,
  description,
  tone = "primary",
  action,
  className,
}: LifestyleStripBannerProps) {
  const palette = TONE_MAP[tone]
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border bg-gradient-to-r shadow-card",
        palette.tint,
        className
      )}
    >
      <div className={cn("absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b", palette.bar)} aria-hidden="true" />
      <div className="grid items-center gap-4 px-5 py-4 sm:grid-cols-[1fr_180px] sm:px-6 lg:grid-cols-[1fr_216px]">
        <div className="min-w-0 space-y-1.5 pl-1">
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider",
              palette.pill
            )}
          >
            {eyebrow}
          </span>
          <h3 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
            {title}
          </h3>
          <p className="line-clamp-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            {description}
          </p>
          {action && <div className="pt-1">{action}</div>}
        </div>

        <div
          className={cn(
            "hidden overflow-hidden rounded-2xl border bg-white p-1.5 shadow-sm sm:block",
            palette.artBorder
          )}
        >
          <img
            src={LIFESTYLE_ART[art]}
            alt={title}
            loading="lazy"
            className="aspect-[4/3] w-full rounded-xl object-cover"
          />
        </div>
      </div>
    </div>
  )
}

interface IllustratedMiniBannerProps {
  art: LifestyleArtKey
  eyebrow?: string
  title: string
  description?: string
  tone?: LifestyleTone
  action?: ReactNode
  className?: string
}

/** Dải minh họa gọn dùng cho đầu form hoặc thẻ thông báo cần thêm sức sống mà không tốn diện tích. */
export function IllustratedMiniBanner({
  art,
  eyebrow,
  title,
  description,
  tone = "cyan",
  action,
  className,
}: IllustratedMiniBannerProps) {
  const palette = TONE_MAP[tone]
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-gradient-to-r p-3.5 sm:flex-row sm:items-center sm:p-4",
        palette.tint,
        className
      )}
    >
      <div
        className={cn(
          "hidden w-24 shrink-0 overflow-hidden rounded-xl border bg-white p-1 shadow-2xs sm:block",
          palette.artBorder
        )}
      >
        <img
          src={LIFESTYLE_ART[art]}
          alt={title}
          loading="lazy"
          className="aspect-[4/3] w-full rounded-lg object-cover"
        />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        {eyebrow && (
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
              palette.pill
            )}
          >
            {eyebrow}
          </span>
        )}
        <h3 className="text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">{title}</h3>
        {description && <p className="text-xs leading-relaxed text-slate-600">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

interface IllustratedEmptyStateProps {
  art: LifestyleArtKey
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  tone?: LifestyleTone
  compact?: boolean
  className?: string
}

/** Trạng thái rỗng có tranh minh họa ấm áp, thay thế hoàn toàn các ô icon xám đơn điệu. */
export function IllustratedEmptyState({
  art,
  title,
  description,
  action,
  tone = "success",
  compact = false,
  className,
}: IllustratedEmptyStateProps) {
  const palette = TONE_MAP[tone]
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-3xl border bg-gradient-to-br text-center shadow-card",
        palette.tint,
        compact ? "gap-2.5 px-5 py-7" : "gap-3.5 px-6 py-12",
        className
      )}
    >
      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-white p-2 shadow-sm",
          palette.artBorder,
          compact ? "w-36" : "w-52 sm:w-56"
        )}
      >
        <img
          src={LIFESTYLE_ART[art]}
          alt={typeof title === "string" ? title : ""}
          loading="lazy"
          className="aspect-[4/3] w-full rounded-xl object-cover"
        />
      </div>
      <div className="space-y-1">
        <h3 className={cn("font-extrabold tracking-tight text-slate-900", compact ? "text-sm" : "text-base sm:text-lg")}>
          {title}
        </h3>
        {description && (
          <p className={cn("mx-auto max-w-md leading-relaxed text-slate-600", compact ? "text-xs" : "text-sm")}>
            {description}
          </p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}

interface LifestyleNavCardProps {
  art: LifestyleArtKey
  badge: string
  title: string
  description?: string
  to: string
  cta: string
  tone?: LifestyleTone
}

/** Thẻ lối sống khoẻ có hình minh hoạ lớn + lối tắt chuyển trang với khung pastel đồng bộ màu tranh. */
export function LifestyleNavCard({
  art,
  badge,
  title,
  description,
  to,
  cta,
  tone = "primary",
}: LifestyleNavCardProps) {
  const palette = TONE_MAP[tone]
  return (
    <Link
      to={to}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-3xl border bg-white shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-lg",
        palette.artBorder
      )}
    >
      <div className={cn("h-1.5 w-full bg-gradient-to-r", palette.bar)} aria-hidden="true" />
      <div className={cn("p-3 pb-2", palette.artBg)}>
        <div className="overflow-hidden rounded-2xl border border-white bg-white p-1 shadow-2xs">
          <img
            src={LIFESTYLE_ART[art]}
            alt={title}
            loading="lazy"
            className="aspect-[4/3] w-full rounded-xl object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4 pt-3">
        <span
          className={cn(
            "w-fit rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
            palette.pill
          )}
        >
          {badge}
        </span>
        <h3 className="mt-2 text-sm font-extrabold tracking-tight text-slate-900 transition-colors group-hover:text-primary-700">
          {title}
        </h3>
        {description && <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-600">{description}</p>}
        <div className={cn("mt-3 flex items-center gap-1 text-xs font-bold transition-colors", !description && "mt-auto pt-3", palette.ctaText)}>
          <span>{cta}</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>
    </Link>
  )
}
