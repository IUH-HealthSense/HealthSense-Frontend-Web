import { useState, useRef, type FormEvent, type RefObject } from "react"
import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"
import { useQueryClient } from "@tanstack/react-query"
import { Lock, Eye, EyeOff, KeyRound, AlertCircle, Loader2, ShieldCheck, Check } from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authApi } from "@/services"
import { useAuthStore } from "@/stores/auth-store"

interface ChangePasswordDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface FieldErrors {
  currentPassword?: string
  newPassword?: string
  confirmPassword?: string
}

interface PasswordChecks {
  hasMinLength: boolean
  hasLettersAndNumbers: boolean
  isDifferentFromCurrent: boolean
  isMatching: boolean
}

type ValidationFailure =
  | { field: "currentPassword"; messageKey: "changePassword.errCurrentRequired"; focus: "current" }
  | {
      field: "newPassword"
      messageKey:
        | "changePassword.errMinLength"
        | "changePassword.errLettersNumbers"
        | "changePassword.errSameAsCurrent"
      focus: "new"
    }
  | { field: "confirmPassword"; messageKey: "changePassword.errMismatch"; focus: null }

type ClassifiedError =
  | { kind: "current_incorrect"; message?: string }
  | { kind: "same_as_current"; message?: string }
  | { kind: "session_expired" }
  | { kind: "general"; message?: string }

function computePasswordChecks(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): PasswordChecks {
  return {
    hasMinLength: newPassword.length >= 8,
    hasLettersAndNumbers: /[a-zA-Z]/.test(newPassword) && /\d/.test(newPassword),
    isDifferentFromCurrent:
      currentPassword.length > 0 && newPassword.length > 0 && newPassword !== currentPassword,
    isMatching: confirmPassword.length > 0 && newPassword === confirmPassword,
  }
}

function validatePasswordFields(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
  checks: PasswordChecks
): ValidationFailure | null {
  if (!currentPassword) {
    return { field: "currentPassword", messageKey: "changePassword.errCurrentRequired", focus: "current" }
  }
  if (!checks.hasMinLength || !checks.hasLettersAndNumbers) {
    return {
      field: "newPassword",
      messageKey: !checks.hasMinLength
        ? "changePassword.errMinLength"
        : "changePassword.errLettersNumbers",
      focus: "new",
    }
  }
  if (currentPassword === newPassword) {
    return { field: "newPassword", messageKey: "changePassword.errSameAsCurrent", focus: "new" }
  }
  if (newPassword !== confirmPassword) {
    return { field: "confirmPassword", messageKey: "changePassword.errMismatch", focus: null }
  }
  return null
}

function classifyChangePasswordError(error: unknown): ClassifiedError {
  const anyErr = error as {
    response?: { status?: number; data?: { code?: number; message?: string } }
    message?: string
  }
  const status = anyErr?.response?.status
  const code = anyErr?.response?.data?.code
  const backendMsg = anyErr?.response?.data?.message

  if (code === 1008) return { kind: "current_incorrect", message: backendMsg }
  if (code === 1009) return { kind: "same_as_current", message: backendMsg }
  if (status === 401 || status === 403 || status === 404) return { kind: "session_expired" }
  return { kind: "general", message: backendMsg || anyErr?.message }
}

function buildLoginRedirectUrl(email?: string) {
  return email ? `/login?email=${encodeURIComponent(email)}` : "/login"
}

function applyChangePasswordError(
  classified: ClassifiedError,
  handlers: {
    setFieldErrors: (errors: FieldErrors) => void
    setCurrentPassword: (value: string) => void
    setNewPassword: (value: string) => void
    setConfirmPassword: (value: string) => void
    setGeneralError: (value: string) => void
    focusCurrent: () => void
    focusNew: () => void
    onSessionExpired: () => void
    messages: {
      incorrectCurrent: string
      sameAsCurrent: string
      general: string
    }
  }
) {
  if (classified.kind === "current_incorrect") {
    handlers.setFieldErrors({ currentPassword: classified.message || handlers.messages.incorrectCurrent })
    handlers.setCurrentPassword("")
    handlers.focusCurrent()
    return
  }
  if (classified.kind === "same_as_current") {
    handlers.setFieldErrors({ newPassword: classified.message || handlers.messages.sameAsCurrent })
    handlers.setNewPassword("")
    handlers.setConfirmPassword("")
    handlers.focusNew()
    return
  }
  if (classified.kind === "session_expired") {
    handlers.onSessionExpired()
    return
  }
  handlers.setGeneralError(classified.message || handlers.messages.general)
}

interface PasswordFieldProps {
  id: string
  label: string
  placeholder: string
  autoComplete: string
  value: string
  show: boolean
  disabled: boolean
  error?: string
  inputRef?: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
  onToggleShow: () => void
}

function PasswordField({
  id,
  label,
  placeholder,
  autoComplete,
  value,
  show,
  disabled,
  error,
  inputRef,
  onChange,
  onToggleShow,
}: PasswordFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-bold text-slate-700">
        {label} <span className="text-danger-500">*</span>
      </Label>
      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          ref={inputRef}
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={placeholder}
          className={`w-full pl-10 pr-11 rounded-xl h-10 bg-white border ${
            error ? "border-danger-400 focus-visible:ring-danger-400" : "border-slate-200"
          } text-slate-900 placeholder:text-slate-400 text-xs focus-visible:ring-2 focus-visible:ring-primary shadow-2xs`}
        />
        <button
          type="button"
          aria-label={label}
          onClick={onToggleShow}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1 cursor-pointer"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {error && <p className="text-[11px] font-bold text-danger-600 pl-1">{error}</p>}
    </div>
  )
}

function PasswordRequirementsChecklist({ checks }: { checks: PasswordChecks }) {
  const { t } = useTranslation("auth")
  const items = [
    { key: "minLength", passed: checks.hasMinLength, label: t("changePassword.reqMinLength") },
    { key: "lettersNumbers", passed: checks.hasLettersAndNumbers, label: t("changePassword.reqLettersNumbers") },
    { key: "different", passed: checks.isDifferentFromCurrent, label: t("changePassword.reqDifferent") },
    { key: "match", passed: checks.isMatching, label: t("changePassword.reqMatch") },
  ]

  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] font-medium text-slate-600 space-y-1.5">
      <div className="font-bold text-slate-800 mb-1">{t("changePassword.requirementsTitle")}</div>
      {items.map((item) => (
        <div key={item.key} className={`flex items-center gap-2 ${item.passed ? "text-success-600 font-semibold" : ""}`}>
          <span
            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
              item.passed ? "bg-success-100 text-success-600" : "bg-slate-200 text-slate-400"
            }`}
          >
            <Check className="w-2.5 h-2.5" />
          </span>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  )
}

function ChangePasswordActions({
  isSubmitting,
  canSubmit,
  onCancel,
}: {
  isSubmitting: boolean
  canSubmit: boolean
  onCancel: () => void
}) {
  const { t } = useTranslation("auth")
  return (
    <div className="flex items-center justify-end gap-2.5 pt-2">
      <Button
        type="button"
        variant="outline"
        disabled={isSubmitting}
        onClick={onCancel}
        className="rounded-xl h-10 px-4 text-xs font-bold border-slate-200 hover:bg-slate-100 cursor-pointer"
      >
        {t("changePassword.cancel")}
      </Button>
      <Button
        type="submit"
        disabled={!canSubmit}
        className="rounded-xl h-10 px-5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/20 transition cursor-pointer flex items-center gap-2"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{t("changePassword.submitting")}</span>
          </>
        ) : (
          <>
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t("changePassword.submit")}</span>
          </>
        )}
      </Button>
    </div>
  )
}

export function ChangePasswordDialog({ open, onOpenChange }: ChangePasswordDialogProps) {
  const { t } = useTranslation("auth")
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const userSession = useAuthStore((state) => state.userSession)
  const clearAuth = useAuthStore((state) => state.clearAuth)

  const currentPasswordRef = useRef<HTMLInputElement>(null)
  const newPasswordRef = useRef<HTMLInputElement>(null)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState("")

  const checks = computePasswordChecks(currentPassword, newPassword, confirmPassword)
  const canSubmit =
    currentPassword.length > 0 &&
    checks.hasMinLength &&
    checks.hasLettersAndNumbers &&
    checks.isDifferentFromCurrent &&
    checks.isMatching &&
    !isSubmitting

  const resetSensitiveState = () => {
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setFieldErrors({})
    setGeneralError("")
    setShowCurrentPassword(false)
    setShowNewPassword(false)
    setShowConfirmPassword(false)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isSubmitting) return
    if (!nextOpen) resetSensitiveState()
    onOpenChange(nextOpen)
  }

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldErrors({})
    setGeneralError("")

    const failure = validatePasswordFields(currentPassword, newPassword, confirmPassword, checks)
    if (failure) {
      setFieldErrors({ [failure.field]: t(failure.messageKey) })
      if (failure.focus === "current") currentPasswordRef.current?.focus()
      if (failure.focus === "new") newPasswordRef.current?.focus()
      return
    }

    setIsSubmitting(true)
    try {
      await authApi.changePassword({ currentPassword, newPassword })
      await queryClient.cancelQueries()
      queryClient.clear()

      const userEmail = userSession?.email
      clearAuth()
      onOpenChange(false)
      navigate(buildLoginRedirectUrl(userEmail), {
        replace: true,
        state: { email: userEmail, successMessage: t("changePassword.successNotice") },
      })
    } catch (error: unknown) {
      applyChangePasswordError(classifyChangePasswordError(error), {
        setFieldErrors,
        setCurrentPassword,
        setNewPassword,
        setConfirmPassword,
        setGeneralError,
        focusCurrent: () => currentPasswordRef.current?.focus(),
        focusNew: () => newPasswordRef.current?.focus(),
        onSessionExpired: () => {
          clearAuth()
          onOpenChange(false)
          navigate("/login", { replace: true })
        },
        messages: {
          incorrectCurrent: t("changePassword.errIncorrectCurrent"),
          sameAsCurrent: t("changePassword.errSameAsCurrent"),
          general: t("changePassword.errGeneral"),
        },
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[460px] p-6 rounded-2xl bg-white border border-slate-200 shadow-2xl">
        <DialogHeader className="space-y-2 text-left">
          <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center border border-primary-200/60 mb-1">
            <KeyRound className="w-5 h-5" />
          </div>
          <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
            {t("changePassword.title")}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 leading-relaxed font-medium">
            {t("changePassword.subtitle")}
          </DialogDescription>
        </DialogHeader>

        <div className="p-3 rounded-xl bg-warning-50/80 border border-warning-200/70 text-warning-900 text-xs font-medium flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-warning-600 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{t("changePassword.securityNotice")}</span>
        </div>

        {generalError && (
          <div className="p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs font-bold flex items-center gap-2.5 shadow-2xs animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-danger-600 shrink-0" />
            <span className="leading-normal flex-1">{generalError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <PasswordField
            id="current-password"
            inputRef={currentPasswordRef}
            label={t("changePassword.currentPasswordLabel")}
            placeholder={t("changePassword.currentPasswordPlaceholder")}
            autoComplete="current-password"
            value={currentPassword}
            show={showCurrentPassword}
            disabled={isSubmitting}
            error={fieldErrors.currentPassword}
            onChange={(value) => {
              setCurrentPassword(value)
              clearFieldError("currentPassword")
            }}
            onToggleShow={() => setShowCurrentPassword((prev) => !prev)}
          />

          <PasswordField
            id="new-password"
            inputRef={newPasswordRef}
            label={t("changePassword.newPasswordLabel")}
            placeholder={t("changePassword.newPasswordPlaceholder")}
            autoComplete="new-password"
            value={newPassword}
            show={showNewPassword}
            disabled={isSubmitting}
            error={fieldErrors.newPassword}
            onChange={(value) => {
              setNewPassword(value)
              clearFieldError("newPassword")
            }}
            onToggleShow={() => setShowNewPassword((prev) => !prev)}
          />

          <PasswordField
            id="confirm-password"
            label={t("changePassword.confirmPasswordLabel")}
            placeholder={t("changePassword.confirmPasswordPlaceholder")}
            autoComplete="new-password"
            value={confirmPassword}
            show={showConfirmPassword}
            disabled={isSubmitting}
            error={fieldErrors.confirmPassword}
            onChange={(value) => {
              setConfirmPassword(value)
              clearFieldError("confirmPassword")
            }}
            onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
          />

          <PasswordRequirementsChecklist checks={checks} />

          <ChangePasswordActions
            isSubmitting={isSubmitting}
            canSubmit={canSubmit}
            onCancel={() => handleOpenChange(false)}
          />
        </form>
      </DialogContent>
    </Dialog>
  )
}
