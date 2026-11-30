import type { FormEvent } from "react"
import { Loader2, RotateCcw, Save } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import type { ProfileFormState } from "./profile-card-helpers"

interface ProfileEditFormProps {
  formState: ProfileFormState
  loading: boolean
  onFieldChange: <K extends keyof ProfileFormState>(field: K, value: ProfileFormState[K]) => void
  onReset: () => void
  onSubmit: (e: FormEvent) => void
}

function BasicInfoFields({
  formState,
  loading,
  onFieldChange,
}: {
  formState: ProfileFormState
  loading: boolean
  onFieldChange: <K extends keyof ProfileFormState>(field: K, value: ProfileFormState[K]) => void
}) {
  const { t } = useTranslation("profile")
  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold text-foreground">{t("form.section1")}</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="display-name-input">
            {t("fields.displayName")} <span className="text-danger-500">*</span>
          </Label>
          <Input
            id="display-name-input"
            disabled={loading}
            value={formState.displayName}
            onChange={(e) => onFieldChange("displayName", e.target.value)}
            placeholder={t("form.displayNamePlaceholder")}
            maxLength={120}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="phone-input">{t("fields.phone")}</Label>
          <Input
            id="phone-input"
            disabled={loading}
            value={formState.phone}
            onChange={(e) => onFieldChange("phone", e.target.value)}
            placeholder={t("form.phonePlaceholder")}
            maxLength={30}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="dob-input">{t("fields.dateOfBirth")}</Label>
          <Input
            id="dob-input"
            type="date"
            disabled={loading}
            value={formState.dateOfBirth}
            onChange={(e) => onFieldChange("dateOfBirth", e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="gender-select">{t("fields.gender")}</Label>
          <Select value={formState.gender} onValueChange={(v) => onFieldChange("gender", v)} disabled={loading}>
            <SelectTrigger id="gender-select" aria-label={t("fields.gender")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="MALE">{t("gender.MALE")}</SelectItem>
              <SelectItem value="FEMALE">{t("gender.FEMALE")}</SelectItem>
              <SelectItem value="OTHER">{t("gender.OTHER")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="address-input">{t("fields.address")}</Label>
        <Input
          id="address-input"
          disabled={loading}
          value={formState.address}
          onChange={(e) => onFieldChange("address", e.target.value)}
          placeholder={t("form.addressPlaceholder")}
          maxLength={500}
        />
      </div>
    </div>
  )
}

export function ProfileEditForm({
  formState,
  loading,
  onFieldChange,
  onReset,
  onSubmit,
}: ProfileEditFormProps) {
  const { t } = useTranslation("profile")

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      <div className="flex items-center justify-between pb-3 border-b border-border/60">
        <h3 className="text-base font-bold text-foreground">{t("form.title")}</h3>
        <span className="text-xs text-muted-foreground">
          <Trans
            t={t}
            i18nKey="form.requiredNote"
            components={{ mark: <span className="text-danger-500 font-bold" /> }}
          />
        </span>
      </div>

      <BasicInfoFields formState={formState} loading={loading} onFieldChange={onFieldChange} />
      <div className="pt-6 border-t border-border/60 flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={onReset}
          className="h-11 rounded-xl border-border font-bold text-muted-foreground text-xs px-5 hover:bg-muted/30 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 mr-2" />
          <span>{t("form.cancel")}</span>
        </Button>
        <Button
          type="submit"
          disabled={loading}
          className="h-11 rounded-xl bg-primary-600 hover:bg-primary-700 font-extrabold text-white text-xs px-6 shadow-md shadow-primary-500/25 flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{t("form.save")}</span>
        </Button>
      </div>
    </form>
  )
}
