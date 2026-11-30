import { Calendar, CalendarDays, MapPin, Phone, RefreshCw, ShieldCheck, User as UserIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatShortDate } from "@/lib/formatters"
import type { UserResponse } from "@/types/profile"

import { getGenderLabelKey } from "./profile-card-helpers"

interface ProfileViewSectionProps {
  user: UserResponse
}

function PersonalInfoSection({ user }: { user: UserResponse }) {
  const { t } = useTranslation("profile")
  return (
    <div>
      <h3 className="text-sm font-extrabold text-muted-foreground/70 uppercase tracking-wider mb-4 flex items-center gap-2">
        <UserIcon className="w-4 h-4 text-muted-foreground/70" />
        <span>{t("view.personalTitle")}</span>
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-muted/30/70 border border-border/60/80 flex flex-col gap-1">
          <span className="text-[11px] font-extrabold text-muted-foreground/70 uppercase tracking-wider flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-muted-foreground/70" />
            <span>{t("fields.phone")}</span>
          </span>
          <span className="text-sm font-bold font-mono text-foreground pl-5">
            {user.phone || (
              <span className="text-muted-foreground/70 font-sans font-normal italic">{t("card.notUpdated")}</span>
            )}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-muted/30/70 border border-border/60/80 flex flex-col gap-1">
          <span className="text-[11px] font-extrabold text-muted-foreground/70 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground/70" />
            <span>{t("fields.dateOfBirth")}</span>
          </span>
          <span className="text-sm font-bold font-mono text-foreground pl-5">
            {user.dateOfBirth || (
              <span className="text-muted-foreground/70 font-sans font-normal italic">{t("card.notUpdated")}</span>
            )}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-muted/30/70 border border-border/60/80 flex flex-col gap-1">
          <span className="text-[11px] font-extrabold text-muted-foreground/70 uppercase tracking-wider flex items-center gap-1.5">
            <UserIcon className="w-3.5 h-3.5 text-muted-foreground/70" />
            <span>{t("fields.gender")}</span>
          </span>
          <span className="text-sm font-bold text-foreground pl-5">
            {user.gender ? (
              t(getGenderLabelKey(user.gender))
            ) : (
              <span className="text-muted-foreground/70 font-normal italic">{t("card.notSpecified")}</span>
            )}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-muted/30/70 border border-border/60/80 flex flex-col gap-1">
          <span className="text-[11px] font-extrabold text-muted-foreground/70 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-muted-foreground/70" />
            <span>{t("fields.address")}</span>
          </span>
          <span className="text-sm font-semibold text-foreground pl-5 leading-relaxed">
            {user.address || (
              <span className="text-muted-foreground/70 font-normal italic">{t("card.noAddress")}</span>
            )}
          </span>
        </div>
      </div>
    </div>
  )
}

export function ProfileViewSection({ user }: ProfileViewSectionProps) {
  const { t } = useTranslation("profile")
  const notUpdated = t("card.notUpdated")

  return (
    <div className="space-y-8">
      <PersonalInfoSection user={user} />

      <div className="pt-6 border-t border-border/60">
        <h3 className="text-sm font-extrabold text-muted-foreground/70 uppercase tracking-wider mb-4 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary-500" />
          <span>{t("view.securityTitle")}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/30 border border-border/60 text-xs">
            <span className="font-bold text-muted-foreground flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-muted-foreground/70" />
              <span>{t("view.joinedAt")}</span>
            </span>
            <span className="font-mono font-bold text-foreground">{formatShortDate(user.createdAt, notUpdated)}</span>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/30 border border-border/60 text-xs">
            <span className="font-bold text-muted-foreground flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-muted-foreground/70" />
              <span>{t("view.lastUpdated")}</span>
            </span>
            <span className="font-mono font-bold text-foreground">
              {formatShortDate(user.updatedAt || user.createdAt, notUpdated)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
