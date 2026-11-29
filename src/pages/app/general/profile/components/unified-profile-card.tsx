import { useState, useRef, type ChangeEvent, type FormEvent, type RefObject } from "react"
import { AlertCircle, Camera, CheckCircle2, Edit2, Loader2, Mail } from "lucide-react"
import { useTranslation } from "react-i18next"

import { AvatarPlaceholder } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/stores/auth-store"
import type { ProfileAccountStatus, ProfileUpdateRequest, UserResponse } from "@/types/profile"

import {
  buildProfileUpdatePayload,
  createProfileFormState,
  extractProfileErrorMessage,
  getRoleLabelKey,
  getStatusBadgeStyle,
  uploadProfileAvatarToS3,
  uploadProfileCccdToS3,
  validateProfileForm,
  type CccdSide,
  type PreviewImageState,
  type ProfileFormState,
} from "./profile-card-helpers"
import { ProfileCccdLightbox } from "./profile-cccd-lightbox"
import { ProfileEditForm } from "./profile-edit-form"
import { ProfileViewSection } from "./profile-view-section"

interface UnifiedProfileCardProps {
  user: UserResponse
  onSave: (payload: ProfileUpdateRequest) => Promise<void>
  onAvatarUpdate?: (newAvatarUrl: string) => void
  loading?: boolean
}

function StatusBadge({ status }: { status?: ProfileAccountStatus }) {
  const { t } = useTranslation("profile")
  const style = getStatusBadgeStyle(status)
  const label = style.labelKey ? t(style.labelKey) : style.fallbackText

  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold border ${style.bg}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} />
      <span>{label}</span>
    </span>
  )
}

function ProfileHeaderBanner({
  user,
  displayName,
  isEditing,
  uploadingAvatar,
  avatarInputRef,
  onAvatarChange,
  onStartEditing,
}: {
  user: UserResponse
  displayName: string
  isEditing: boolean
  uploadingAvatar: boolean
  avatarInputRef: RefObject<HTMLInputElement | null>
  onAvatarChange: (e: ChangeEvent<HTMLInputElement>) => void
  onStartEditing: () => void
}) {
  const { t } = useTranslation("profile")

  return (
    <div className="bg-muted/30 p-6 border-b border-border">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="relative group shrink-0">
            <AvatarPlaceholder
              src={user.avatarUrl}
              name={displayName}
              size="2xl"
              className="rounded-full border-4 border-white shadow-md transition-transform group-hover:scale-[1.02] overflow-hidden"
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              className="absolute inset-0 flex flex-col items-center justify-center rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition cursor-pointer disabled:opacity-100 disabled:cursor-wait"
              title={t("card.changeAvatar")}
            >
              {uploadingAvatar ? (
                <Loader2 className="w-6 h-6 animate-spin text-white" />
              ) : (
                <>
                  <Camera className="w-6 h-6 text-white mb-0.5" />
                  <span className="text-[10px] font-extrabold uppercase tracking-wider">{t("card.changePhoto")}</span>
                </>
              )}
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg,.heic,.heif,.avif,.tiff,.ico"
              className="hidden"
              onChange={onAvatarChange}
              disabled={uploadingAvatar}
            />
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-extrabold bg-primary-600 text-white uppercase tracking-wider shadow-xs shadow-primary-500/20">
                {t(getRoleLabelKey(user.role))}
              </span>
              <StatusBadge status={user.status} />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground truncate tracking-tight">{displayName}</h2>
            <p className="text-sm font-mono font-medium text-muted-foreground flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-muted-foreground/70 shrink-0" />
              <span className="truncate">{user.email || t("card.noEmail")}</span>
            </p>
          </div>
        </div>

        <div className="w-full sm:w-auto flex justify-end">
          {!isEditing ? (
            <Button
              type="button"
              onClick={onStartEditing}
              className="h-10 rounded-xl font-extrabold text-xs px-5 shadow-sm flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
            >
              <Edit2 className="w-4 h-4" />
              <span>{t("card.edit")}</span>
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-50 text-primary-700 text-xs font-bold border border-primary-200">
              <Edit2 className="w-3.5 h-3.5 animate-pulse" />
              <span>{t("card.editing")}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function ProfileAlerts({
  errorMsg,
  successMsg,
  isEditing,
}: {
  errorMsg: string | null
  successMsg: string | null
  isEditing: boolean
}) {
  return (
    <>
      {errorMsg && (
        <div className="mb-6 p-4 rounded-2xl bg-danger-50 border border-danger-200 text-danger-800 text-xs font-bold flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-danger-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && !isEditing && (
        <div className="mb-6 p-4 rounded-2xl bg-success-50 border border-success-200 text-success-800 text-xs font-bold flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-success-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
    </>
  )
}

function UnifiedProfileCardContent({ user, onSave, onAvatarUpdate, loading = false }: UnifiedProfileCardProps) {
  const { t } = useTranslation("profile")
  const { toast } = useToast()
  const userSession = useAuthStore((state) => state.userSession)
  const setUserSession = useAuthStore((state) => state.setUserSession)

  const avatarInputRef = useRef<HTMLInputElement>(null)
  const frontCccdInputRef = useRef<HTMLInputElement>(null)
  const backCccdInputRef = useRef<HTMLInputElement>(null)

  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingFrontCccd, setUploadingFrontCccd] = useState(false)
  const [uploadingBackCccd, setUploadingBackCccd] = useState(false)
  const [previewImage, setPreviewImage] = useState<PreviewImageState | null>(null)
  const [showSensitive, setShowSensitive] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [formState, setFormState] = useState<ProfileFormState>(() => createProfileFormState(user))
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const currentDisplayName = user.displayName || user.fullName || user.email || t("card.defaultUser")

  const updateField = <K extends keyof ProfileFormState>(field: K, value: ProfileFormState[K]) => {
    setFormState((prev) => ({ ...prev, [field]: value }))
  }

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast({ variant: "destructive", title: t("toast.fileTooLarge"), description: t("toast.avatarTooLarge") })
      return
    }
    setUploadingAvatar(true)
    try {
      const publicUrl = await uploadProfileAvatarToS3(file, t("toast.avatarPresignError"))
      onAvatarUpdate?.(publicUrl)
      if (userSession && setUserSession) setUserSession({ ...userSession, avatarUrl: publicUrl })
      toast({ title: t("toast.avatarSuccessTitle"), description: t("toast.avatarSuccessDescription") })
    } catch (err: unknown) {
      console.error("Failed to upload avatar:", err)
      toast({
        variant: "destructive",
        title: t("toast.uploadFailed"),
        description: extractProfileErrorMessage(err, t("toast.avatarUploadError")),
      })
    } finally {
      setUploadingAvatar(false)
      if (avatarInputRef.current) avatarInputRef.current.value = ""
    }
  }

  const handleCccdFileUpload = async (file: File, side: CccdSide) => {
    const isFront = side === "FRONT"
    if (file.size > 10 * 1024 * 1024) {
      toast({ variant: "destructive", title: t("toast.fileTooLarge"), description: t("toast.cccdTooLarge") })
      return
    }
    const setUploading = isFront ? setUploadingFrontCccd : setUploadingBackCccd
    const inputRef = isFront ? frontCccdInputRef : backCccdInputRef
    setUploading(true)
    try {
      const publicUrl = await uploadProfileCccdToS3(file, side, t("toast.cccdPresignError"))
      setFormState((prev) =>
        isFront
          ? { ...prev, identityCardFrontUrl: publicUrl, identityCardFrontRotate: 0 }
          : { ...prev, identityCardBackUrl: publicUrl, identityCardBackRotate: 0 }
      )
      toast({
        title: isFront ? t("toast.cccdFrontSuccess") : t("toast.cccdBackSuccess"),
        description: t("toast.cccdSuccessDescription"),
      })
    } catch (err: unknown) {
      console.error("Failed to upload CCCD:", err)
      toast({
        variant: "destructive",
        title: t("toast.uploadFailed"),
        description: extractProfileErrorMessage(err, t("toast.cccdUploadError")),
      })
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const handleRotateCccd = (side: CccdSide, delta: 1 | -1) => {
    setFormState((prev) =>
      side === "FRONT"
        ? { ...prev, identityCardFrontRotate: (prev.identityCardFrontRotate + delta + 4) % 4 }
        : { ...prev, identityCardBackRotate: (prev.identityCardBackRotate + delta + 4) % 4 }
    )
  }

  const handleRemoveCccd = (side: CccdSide) => {
    setFormState((prev) =>
      side === "FRONT"
        ? { ...prev, identityCardFrontUrl: "", identityCardFrontRotate: 0 }
        : { ...prev, identityCardBackUrl: "", identityCardBackRotate: 0 }
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    const validationKey = validateProfileForm(formState)
    if (validationKey) {
      setErrorMsg(t(validationKey))
      return
    }
    try {
      await onSave(buildProfileUpdatePayload(formState))
      setSuccessMsg(t("toast.saveSuccessMessage"))
      setIsEditing(false)
      toast({ title: t("toast.saveSuccessTitle"), description: t("toast.saveSuccessDescription") })
    } catch (err: unknown) {
      setErrorMsg(extractProfileErrorMessage(err, t("toast.saveFailed")))
    }
  }

  const handleReset = () => {
    setFormState(createProfileFormState(user))
    setErrorMsg(null)
    setSuccessMsg(null)
    setIsEditing(false)
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
      <ProfileHeaderBanner
        user={user}
        displayName={currentDisplayName}
        isEditing={isEditing}
        uploadingAvatar={uploadingAvatar}
        avatarInputRef={avatarInputRef}
        onAvatarChange={handleAvatarChange}
        onStartEditing={() => setIsEditing(true)}
      />

      <div className="p-6">
        <ProfileAlerts errorMsg={errorMsg} successMsg={successMsg} isEditing={isEditing} />

        {!isEditing ? (
          <ProfileViewSection
            user={user}
            showSensitive={showSensitive}
            onToggleSensitive={() => setShowSensitive((prev) => !prev)}
            onPreviewImage={setPreviewImage}
          />
        ) : (
          <ProfileEditForm
            formState={formState}
            loading={loading}
            uploadingFrontCccd={uploadingFrontCccd}
            uploadingBackCccd={uploadingBackCccd}
            frontCccdInputRef={frontCccdInputRef}
            backCccdInputRef={backCccdInputRef}
            onFieldChange={updateField}
            onUploadCccd={handleCccdFileUpload}
            onRotate={handleRotateCccd}
            onRemoveCccd={handleRemoveCccd}
            onReset={handleReset}
            onSubmit={handleSubmit}
          />
        )}
      </div>

      <ProfileCccdLightbox
        previewImage={previewImage}
        onClose={() => setPreviewImage(null)}
        onRotateLeft={() =>
          setPreviewImage((prev) => (prev ? { ...prev, rotate: (prev.rotate - 1 + 4) % 4 } : null))
        }
        onRotateRight={() =>
          setPreviewImage((prev) => (prev ? { ...prev, rotate: (prev.rotate + 1) % 4 } : null))
        }
      />
    </div>
  )
}

export function UnifiedProfileCard({ user, onSave, onAvatarUpdate, loading = false }: UnifiedProfileCardProps) {
  const formKey = `${user.id || "u"}-${user.updatedAt || user.displayName || "init"}`
  return (
    <UnifiedProfileCardContent
      key={formKey}
      user={user}
      onSave={onSave}
      onAvatarUpdate={onAvatarUpdate}
      loading={loading}
    />
  )
}
