import i18n from "@/lib/i18n"
import { profileApi } from "@/services"
import type { ProfileAccountStatus, ProfileUpdateRequest, UserResponse } from "@/types/profile"

export type CccdSide = "FRONT" | "BACK"

export interface PreviewImageState {
  url: string
  title: string
  rotate: number
}

export interface ProfileFormState {
  displayName: string
  phone: string
  dateOfBirth: string
  gender: string
  address: string
  citizenId: string
  bankAccount: string
  healthInsuranceNumber: string
  identityCardFrontUrl: string
  identityCardBackUrl: string
  identityCardFrontRotate: number
  identityCardBackRotate: number
}

export function createProfileFormState(user: UserResponse): ProfileFormState {
  return {
    displayName: user.displayName || user.fullName || "",
    phone: user.phone || "",
    dateOfBirth: user.dateOfBirth || "",
    gender: user.gender || "MALE",
    address: user.address || "",
    citizenId: user.citizenId || "",
    bankAccount: user.bankAccount || "",
    healthInsuranceNumber: user.healthInsuranceNumber || "",
    identityCardFrontUrl: user.identityCardFrontUrl || "",
    identityCardBackUrl: user.identityCardBackUrl || "",
    identityCardFrontRotate: user.identityCardFrontRotate ?? 0,
    identityCardBackRotate: user.identityCardBackRotate ?? 0,
  }
}

export function maskSensitiveText(val?: string): string {
  if (!val) return i18n.t("profile:card.notProvided")
  if (val.length <= 4) return "****"
  const visibleLength = Math.min(4, Math.floor(val.length / 3))
  const prefix = val.substring(0, visibleLength)
  const suffix = val.substring(val.length - visibleLength)
  return `${prefix}${"*".repeat(Math.max(4, val.length - visibleLength * 2))}${suffix}`
}

export function getStatusBadgeStyle(status?: ProfileAccountStatus): {
  bg: string
  dot: string
  labelKey?: "status.ACTIVE" | "status.PENDING_VERIFY" | "status.INACTIVE" | "status.LOCKED" | "status.BANNED"
  fallbackText?: string
} {
  switch (status) {
    case "ACTIVE":
      return { bg: "bg-success-50 text-success-700 border-success-200", dot: "bg-success-500", labelKey: "status.ACTIVE" }
    case "PENDING_VERIFY":
      return { bg: "bg-warning-50 text-warning-700 border-warning-200", dot: "bg-warning-500", labelKey: "status.PENDING_VERIFY" }
    case "INACTIVE":
      return { bg: "bg-muted text-muted-foreground border-border", dot: "bg-slate-400", labelKey: "status.INACTIVE" }
    case "LOCKED":
      return { bg: "bg-danger-50 text-danger-700 border-danger-200", dot: "bg-danger-500", labelKey: "status.LOCKED" }
    case "BANNED":
      return { bg: "bg-primary-50 text-primary-700 border-primary-200", dot: "bg-primary-600", labelKey: "status.BANNED" }
    default:
      return {
        bg: "bg-muted text-foreground/80 border-border",
        dot: "bg-muted/300",
        labelKey: status ? undefined : "status.ACTIVE",
        fallbackText: status,
      }
  }
}

export function getRoleLabelKey(role?: string) {
  if (role === "SUPER_ADMIN") return "role.SUPER_ADMIN" as const
  if (role === "ADMIN") return "role.ADMIN" as const
  if (role === "DOCTOR") return "role.DOCTOR" as const
  return "role.MEMBER" as const
}

export function getGenderLabelKey(gender?: string) {
  if (gender === "MALE") return "gender.MALE" as const
  if (gender === "FEMALE") return "gender.FEMALE" as const
  return "gender.OTHER" as const
}

export function extractProfileErrorMessage(err: unknown, fallback: string): string {
  const anyErr = err as { message?: string; response?: { data?: { message?: string } } }
  return anyErr?.response?.data?.message || anyErr?.message || fallback
}

export function validateProfileForm(state: ProfileFormState) {
  if (!state.displayName.trim()) return "validation.displayNameRequired" as const
  if (state.displayName.length > 120) return "validation.displayNameTooLong" as const
  if (state.phone && state.phone.length > 30) return "validation.phoneTooLong" as const
  if (state.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(state.dateOfBirth)) return "validation.dateOfBirthFormat" as const
  if (state.citizenId && state.citizenId.length > 20) return "validation.citizenIdTooLong" as const
  return null
}

export function buildProfileUpdatePayload(state: ProfileFormState): ProfileUpdateRequest {
  return {
    displayName: state.displayName.trim(),
    phone: state.phone.trim() || undefined,
    dateOfBirth: state.dateOfBirth || undefined,
    gender: state.gender || undefined,
    address: state.address.trim() || undefined,
    citizenId: state.citizenId.trim() || undefined,
    bankAccount: state.bankAccount.trim() || undefined,
    healthInsuranceNumber: state.healthInsuranceNumber.trim() || undefined,
    identityCardFrontUrl: state.identityCardFrontUrl.trim() || undefined,
    identityCardBackUrl: state.identityCardBackUrl.trim() || undefined,
    identityCardFrontRotate: state.identityCardFrontRotate,
    identityCardBackRotate: state.identityCardBackRotate,
  }
}

export function resolveFileContentType(file: File) {
  return file.type && file.type.trim() ? file.type.trim().toLowerCase() : "image/jpeg"
}

export async function uploadProfileAvatarToS3(file: File, presignErrorMessage: string) {
  const contentType = resolveFileContentType(file)
  const presignRes = await profileApi.generateAvatarPresignedUrl({
    fileName: file.name.trim(),
    contentType,
  })
  const { uploadUrl, publicUrl } = presignRes.data || {}
  if (!uploadUrl || !publicUrl) {
    throw new Error(presignErrorMessage)
  }
  await profileApi.uploadFileToS3(uploadUrl, file, contentType)
  await profileApi.updateMe({ avatarUrl: publicUrl })
  return publicUrl
}

export async function uploadProfileCccdToS3(file: File, side: CccdSide, presignErrorMessage: string) {
  const contentType = resolveFileContentType(file)
  const presignRes = await profileApi.generateIdentityCardPresignedUrl({
    fileName: file.name.trim(),
    contentType,
    cardSide: side,
  })
  const { uploadUrl, publicUrl } = presignRes.data || {}
  if (!uploadUrl || !publicUrl) {
    throw new Error(presignErrorMessage)
  }
  await profileApi.uploadFileToS3(uploadUrl, file, contentType)
  return publicUrl
}
