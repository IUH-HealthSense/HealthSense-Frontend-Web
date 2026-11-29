import type { ReactNode } from "react"
import {
  Building2,
  Calendar,
  CalendarDays,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck,
  HeartHandshake,
  MapPin,
  Maximize2,
  Phone,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatShortDate } from "@/lib/formatters"
import type { UserResponse } from "@/types/profile"

import { getGenderLabelKey, maskSensitiveText, type PreviewImageState } from "./profile-card-helpers"

interface ProfileViewSectionProps {
  user: UserResponse
  showSensitive: boolean
  onToggleSensitive: () => void
  onPreviewImage: (preview: PreviewImageState) => void
}

function SensitiveInfoTile({
  icon,
  label,
  value,
  showSensitive,
}: {
  icon: ReactNode
  label: string
  value?: string
  showSensitive: boolean
}) {
  const { t } = useTranslation("profile")
  return (
    <div className="p-4 rounded-2xl bg-muted/40 border border-border flex flex-col gap-1">
      <span className="text-[11px] font-extrabold text-primary-500 uppercase tracking-wider flex items-center gap-1.5">
        {icon}
        <span>{label}</span>
      </span>
      <span className="text-sm font-bold font-mono text-foreground pl-5">
        {value ? (
          showSensitive ? value : maskSensitiveText(value)
        ) : (
          <span className="text-muted-foreground/70 font-sans font-normal italic">{t("card.notUpdated")}</span>
        )}
      </span>
    </div>
  )
}

function CccdReadOnlyCard({
  title,
  emptyLabel,
  imageUrl,
  rotate,
  onPreview,
}: {
  title: string
  emptyLabel: string
  imageUrl?: string
  rotate: number
  onPreview: () => void
}) {
  const { t } = useTranslation("profile")
  return (
    <div className="rounded-2xl border border-border bg-muted/30/40 p-4 flex flex-col items-center">
      <div className="w-full flex items-center justify-between mb-3">
        <span className="text-xs font-extrabold text-foreground/80 flex items-center gap-1.5">
          <FileCheck className="w-4 h-4 text-success-600" />
          <span>{title}</span>
        </span>
        {imageUrl && (
          <button
            type="button"
            onClick={onPreview}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 hover:text-primary-700 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>{t("cccd.viewDetail")}</span>
          </button>
        )}
      </div>

      {imageUrl ? (
        <div className="w-full h-44 rounded-xl overflow-hidden bg-muted/50 flex items-center justify-center p-2 border border-border">
          <img
            src={imageUrl}
            alt={title}
            className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
            style={{
              transform: `rotate(${rotate * 90}deg)`,
              transition: "transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          />
        </div>
      ) : (
        <div className="w-full h-44 rounded-xl border-2 border-dashed border-border bg-white flex flex-col items-center justify-center text-muted-foreground/70 gap-2">
          <CreditCard className="w-8 h-8 text-muted-foreground/50" />
          <span className="text-xs font-semibold">{emptyLabel}</span>
        </div>
      )}
    </div>
  )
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

export function ProfileViewSection({
  user,
  showSensitive,
  onToggleSensitive,
  onPreviewImage,
}: ProfileViewSectionProps) {
  const { t } = useTranslation("profile")
  const notUpdated = t("card.notUpdated")

  return (
    <div className="space-y-8">
      <PersonalInfoSection user={user} />

      <div className="pt-6 border-t border-border/60">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-muted-foreground/70 uppercase tracking-wider flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary-500" />
            <span>{t("view.identityTitle")}</span>
          </h3>
          <button
            type="button"
            onClick={onToggleSensitive}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-600 hover:text-primary-700 cursor-pointer"
          >
            {showSensitive ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>{t("view.hideSensitive")}</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>{t("view.showSensitive")}</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <SensitiveInfoTile
            icon={<CreditCard className="w-3.5 h-3.5 text-primary-500" />}
            label={t("view.citizenId")}
            value={user.citizenId}
            showSensitive={showSensitive}
          />
          <SensitiveInfoTile
            icon={<Building2 className="w-3.5 h-3.5 text-primary-500" />}
            label={t("fields.bankAccount")}
            value={user.bankAccount}
            showSensitive={showSensitive}
          />
          <SensitiveInfoTile
            icon={<HeartHandshake className="w-3.5 h-3.5 text-primary-500" />}
            label={t("fields.healthInsurance")}
            value={user.healthInsuranceNumber}
            showSensitive={showSensitive}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <CccdReadOnlyCard
            title={t("cccd.front")}
            emptyLabel={t("cccd.frontNotUploaded")}
            imageUrl={user.identityCardFrontUrl}
            rotate={user.identityCardFrontRotate ?? 0}
            onPreview={() => {
              if (!user.identityCardFrontUrl) return
              onPreviewImage({
                url: user.identityCardFrontUrl,
                title: t("cccd.front"),
                rotate: user.identityCardFrontRotate ?? 0,
              })
            }}
          />
          <CccdReadOnlyCard
            title={t("cccd.back")}
            emptyLabel={t("cccd.backNotUploaded")}
            imageUrl={user.identityCardBackUrl}
            rotate={user.identityCardBackRotate ?? 0}
            onPreview={() => {
              if (!user.identityCardBackUrl) return
              onPreviewImage({
                url: user.identityCardBackUrl,
                title: t("cccd.back"),
                rotate: user.identityCardBackRotate ?? 0,
              })
            }}
          />
        </div>
      </div>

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
