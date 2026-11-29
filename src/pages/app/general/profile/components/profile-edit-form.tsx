import type { FormEvent, RefObject } from "react"
import { CreditCard, Loader2, RotateCcw, RotateCw, Save, Trash2, UploadCloud } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import type { CccdSide, ProfileFormState } from "./profile-card-helpers"

interface ProfileEditFormProps {
  formState: ProfileFormState
  loading: boolean
  uploadingFrontCccd: boolean
  uploadingBackCccd: boolean
  frontCccdInputRef: RefObject<HTMLInputElement | null>
  backCccdInputRef: RefObject<HTMLInputElement | null>
  onFieldChange: <K extends keyof ProfileFormState>(field: K, value: ProfileFormState[K]) => void
  onUploadCccd: (file: File, side: CccdSide) => void
  onRotate: (side: CccdSide, delta: 1 | -1) => void
  onRemoveCccd: (side: CccdSide) => void
  onReset: () => void
  onSubmit: (e: FormEvent) => void
}

function CccdUploadCard({
  title,
  emptyLabel,
  imageUrl,
  rotate,
  uploading,
  inputRef,
  onSelectFile,
  onRotateLeft,
  onRotateRight,
  onRemove,
}: {
  title: string
  emptyLabel: string
  imageUrl: string
  rotate: number
  uploading: boolean
  inputRef: RefObject<HTMLInputElement | null>
  onSelectFile: (file: File) => void
  onRotateLeft: () => void
  onRotateRight: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation("profile")
  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-foreground flex items-center gap-1.5">
          <CreditCard className="w-4 h-4 text-primary-600" />
          <span>{title}</span>
        </span>
        {imageUrl && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-success-50 text-success-700 border border-success-200">
            {t("cccd.rotation", { deg: rotate * 90 })}
          </span>
        )}
      </div>

      <div className="relative w-full h-48 rounded-xl bg-muted/50 border border-border overflow-hidden flex items-center justify-center p-2 group">
        {uploading ? (
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
            <span className="text-xs font-bold">{t("cccd.uploading")}</span>
          </div>
        ) : imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
            style={{
              transform: `rotate(${rotate * 90}deg)`,
              transition: "transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-muted-foreground/70 gap-2 p-4 text-center">
            <UploadCloud className="w-8 h-8 text-muted-foreground/50" />
            <span className="text-xs font-bold text-muted-foreground">{emptyLabel}</span>
            <span className="text-[10px] text-muted-foreground/70">{t("cccd.fileHint")}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <input
          ref={inputRef}
          type="file"
          accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onSelectFile(file)
          }}
          disabled={uploading}
        />

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="h-9 rounded-xl text-xs font-bold border-border hover:bg-white cursor-pointer"
        >
          <UploadCloud className="w-3.5 h-3.5 mr-1.5 text-primary-600" />
          <span>{imageUrl ? t("card.changePhoto") : t("cccd.upload")}</span>
        </Button>

        {imageUrl && (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRotateLeft}
              title={t("cccd.rotateLeft90")}
              className="h-9 w-9 p-0 rounded-xl border-border hover:bg-white text-foreground/80 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRotateRight}
              title={t("cccd.rotateRight90")}
              className="h-9 w-9 p-0 rounded-xl border-border hover:bg-white text-foreground/80 cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              title={t("cccd.remove")}
              className="h-9 w-9 p-0 rounded-xl text-danger-500 hover:bg-danger-50 hover:text-danger-600 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  )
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

function SensitiveNumberFields({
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
    <div className="space-y-4 pt-6 border-t border-border/60">
      <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
        <CreditCard className="w-4 h-4 text-primary-500" />
        <span>{t("form.section2")}</span>
      </h4>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="citizen-id-input">{t("fields.citizenId")}</Label>
          <Input
            id="citizen-id-input"
            disabled={loading}
            value={formState.citizenId}
            onChange={(e) => onFieldChange("citizenId", e.target.value)}
            placeholder={t("form.citizenIdPlaceholder")}
            maxLength={20}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bank-account-input">{t("fields.bankAccount")}</Label>
          <Input
            id="bank-account-input"
            disabled={loading}
            value={formState.bankAccount}
            onChange={(e) => onFieldChange("bankAccount", e.target.value)}
            placeholder={t("form.bankAccountPlaceholder")}
            maxLength={100}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="health-ins-input">{t("fields.healthInsurance")}</Label>
          <Input
            id="health-ins-input"
            disabled={loading}
            value={formState.healthInsuranceNumber}
            onChange={(e) => onFieldChange("healthInsuranceNumber", e.target.value)}
            placeholder={t("form.healthInsurancePlaceholder")}
            maxLength={50}
          />
        </div>
      </div>
    </div>
  )
}

export function ProfileEditForm({
  formState,
  loading,
  uploadingFrontCccd,
  uploadingBackCccd,
  frontCccdInputRef,
  backCccdInputRef,
  onFieldChange,
  onUploadCccd,
  onRotate,
  onRemoveCccd,
  onReset,
  onSubmit,
}: ProfileEditFormProps) {
  const { t } = useTranslation("profile")
  const busy = loading || uploadingFrontCccd || uploadingBackCccd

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
      <SensitiveNumberFields formState={formState} loading={loading} onFieldChange={onFieldChange} />

      <div className="space-y-4 pt-6 border-t border-border/60">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-primary-500" />
            <span>{t("form.section3")}</span>
          </h4>
          <span className="text-[11px] text-muted-foreground/70 italic">{t("form.section3Hint")}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <CccdUploadCard
            title={t("cccd.front")}
            emptyLabel={t("cccd.frontEmpty")}
            imageUrl={formState.identityCardFrontUrl}
            rotate={formState.identityCardFrontRotate}
            uploading={uploadingFrontCccd}
            inputRef={frontCccdInputRef}
            onSelectFile={(file) => onUploadCccd(file, "FRONT")}
            onRotateLeft={() => onRotate("FRONT", -1)}
            onRotateRight={() => onRotate("FRONT", 1)}
            onRemove={() => onRemoveCccd("FRONT")}
          />
          <CccdUploadCard
            title={t("cccd.back")}
            emptyLabel={t("cccd.backEmpty")}
            imageUrl={formState.identityCardBackUrl}
            rotate={formState.identityCardBackRotate}
            uploading={uploadingBackCccd}
            inputRef={backCccdInputRef}
            onSelectFile={(file) => onUploadCccd(file, "BACK")}
            onRotateLeft={() => onRotate("BACK", -1)}
            onRotateRight={() => onRotate("BACK", 1)}
            onRemove={() => onRemoveCccd("BACK")}
          />
        </div>
      </div>

      <div className="pt-6 border-t border-border/60 flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onReset}
          className="h-11 rounded-xl border-border font-bold text-muted-foreground text-xs px-5 hover:bg-muted/30 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 mr-2" />
          <span>{t("form.cancel")}</span>
        </Button>
        <Button
          type="submit"
          disabled={busy}
          className="h-11 rounded-xl bg-primary-600 hover:bg-primary-700 font-extrabold text-white text-xs px-6 shadow-md shadow-primary-500/25 flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{t("form.save")}</span>
        </Button>
      </div>
    </form>
  )
}
