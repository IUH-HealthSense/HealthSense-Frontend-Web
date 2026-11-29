import { useState, type FormEvent } from "react"
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, ShieldCheck, LogIn } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { forgotPasswordApi } from "@/services"

interface ResetPasswordFormProps {
  resetToken: string
  onComplete: () => void
  isCompleted: boolean
  email?: string
  onTokenExpired?: () => void
}

interface ResetChecks {
  hasMinLength: boolean
  hasLettersAndNumbers: boolean
  isMatching: boolean
}

type ResetValidationKey =
  | "forgotPassword.reset.missingToken"
  | "forgotPassword.reset.weakPassword"
  | "forgotPassword.reset.mismatch"

function computeResetChecks(newPassword: string, confirmPassword: string): ResetChecks {
  return {
    hasMinLength: newPassword.length >= 8,
    hasLettersAndNumbers: /[a-zA-Z]/.test(newPassword) && /\d/.test(newPassword),
    isMatching: newPassword !== "" && newPassword === confirmPassword,
  }
}

function validateResetPassword(resetToken: string, checks: ResetChecks): ResetValidationKey | null {
  if (!resetToken) return "forgotPassword.reset.missingToken"
  if (!checks.hasMinLength || !checks.hasLettersAndNumbers) return "forgotPassword.reset.weakPassword"
  if (!checks.isMatching) return "forgotPassword.reset.mismatch"
  return null
}

function classifyResetError(error: unknown): { expired: boolean; message?: string } {
  const anyErr = error as {
    response?: { status?: number; data?: { code?: number; message?: string } }
    message?: string
  }
  const status = anyErr?.response?.status
  const code = anyErr?.response?.data?.code
  const backendMsg = anyErr?.response?.data?.message

  if (status === 401 || code === 1007) {
    return { expired: true, message: backendMsg }
  }
  return { expired: false, message: backendMsg || anyErr?.message }
}

function ResetSuccessView({ email, onBackToLogin }: { email?: string; onBackToLogin: () => void }) {
  const { t } = useTranslation("auth")
  return (
    <div className="w-full flex flex-col items-center text-center py-4 gap-6 animate-in fade-in zoom-in-95 duration-500">
      <div className="w-16 h-16 rounded-full bg-success-50 text-success-600 flex items-center justify-center shadow-lg border border-success-200">
        <CheckCircle2 className="w-8 h-8 text-success-600" />
      </div>

      <div className="space-y-2">
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">
          {t("forgotPassword.reset.completeTitle")}
        </h2>
        <p className="text-slate-600 text-xs sm:text-sm font-medium max-w-[320px] mx-auto leading-relaxed">
          {t("forgotPassword.reset.completeDesc")}
        </p>
      </div>

      <div className="w-full mt-2">
        <Button
          type="button"
          data-email={email || undefined}
          onClick={onBackToLogin}
          className="w-full rounded-xl h-11 font-bold text-sm bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition duration-200 cursor-pointer flex items-center justify-center gap-2"
        >
          <LogIn className="w-4 h-4" />
          <span>{t("forgotPassword.reset.backToLogin")}</span>
        </Button>
      </div>
    </div>
  )
}

function ResetPasswordInput({
  id,
  label,
  value,
  show,
  onChange,
  onToggleShow,
}: {
  id: string
  label: string
  value: string
  show: boolean
  onChange: (value: string) => void
  onToggleShow: () => void
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-bold text-slate-700 ml-1">
        {label}
      </Label>
      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          id={id}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          placeholder="••••••••"
          className="w-full pl-10 pr-11 rounded-xl h-11 bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-primary transition text-sm shadow-2xs hover:border-slate-300"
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
    </div>
  )
}

function ResetRequirementsChecklist({ checks }: { checks: ResetChecks }) {
  const { t } = useTranslation("auth")
  const items = [
    { key: "minLength", passed: checks.hasMinLength, label: t("forgotPassword.reset.reqMinLength") },
    { key: "lettersNumbers", passed: checks.hasLettersAndNumbers, label: t("forgotPassword.reset.reqLettersNumbers") },
    { key: "match", passed: checks.isMatching, label: t("forgotPassword.reset.reqMatch") },
  ]

  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] font-medium text-slate-600 space-y-1.5">
      <div className="font-bold text-slate-800 mb-1">{t("forgotPassword.reset.requirementsTitle")}</div>
      {items.map((item) => (
        <div key={item.key} className={`flex items-center gap-2 ${item.passed ? "text-success-600 font-semibold" : ""}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${item.passed ? "bg-success-500" : "bg-slate-300"}`} />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  )
}

export function ResetPasswordForm({
  resetToken,
  onComplete,
  isCompleted,
  email,
  onTokenExpired,
}: ResetPasswordFormProps) {
  const { t } = useTranslation("auth")
  const navigate = useNavigate()
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")

  const checks = computeResetChecks(newPassword, confirmPassword)
  const canSubmit = !isSubmitting && checks.hasMinLength && checks.hasLettersAndNumbers && checks.isMatching

  async function handleResetSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage("")

    const validationKey = validateResetPassword(resetToken, checks)
    if (validationKey) {
      setErrorMessage(t(validationKey))
      return
    }

    setIsSubmitting(true)
    try {
      await forgotPasswordApi.resetPassword({ resetToken, newPassword })
      onComplete()
    } catch (error: unknown) {
      const classified = classifyResetError(error)
      if (classified.expired) {
        setErrorMessage(classified.message || t("forgotPassword.reset.tokenExpired"))
        setTimeout(() => {
          onTokenExpired?.()
        }, 2000)
        return
      }
      setErrorMessage(classified.message || t("forgotPassword.reset.resetFailed"))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isCompleted) {
    return (
      <ResetSuccessView
        email={email}
        onBackToLogin={() => {
          const loginUrl = email ? `/login?email=${encodeURIComponent(email)}` : "/login"
          navigate(loginUrl, { replace: true, state: { email } })
        }}
      />
    )
  }

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-full bg-success-50 text-success-600 flex items-center justify-center mb-4 shadow-2xs border border-success-200/60">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">{t("forgotPassword.reset.title")}</h2>
        <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
          {t("forgotPassword.reset.subtitle")}
        </p>
      </div>

      <form onSubmit={handleResetSubmit} className="flex flex-col gap-4 w-full">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs font-bold flex items-center gap-2.5 shadow-2xs animate-in fade-in duration-200">
            <AlertCircle className="w-4 h-4 text-danger-600 shrink-0" />
            <span className="leading-normal flex-1">{errorMessage}</span>
          </div>
        )}

        <ResetPasswordInput
          id="newPassword"
          label={t("forgotPassword.reset.newPasswordLabel")}
          value={newPassword}
          show={showNewPassword}
          onChange={setNewPassword}
          onToggleShow={() => setShowNewPassword((prev) => !prev)}
        />

        <ResetPasswordInput
          id="confirmPassword"
          label={t("forgotPassword.reset.confirmPasswordLabel")}
          value={confirmPassword}
          show={showConfirmPassword}
          onChange={setConfirmPassword}
          onToggleShow={() => setShowConfirmPassword((prev) => !prev)}
        />

        <ResetRequirementsChecklist checks={checks} />

        <Button
          type="submit"
          disabled={!canSubmit}
          className="w-full rounded-xl h-11 mt-2 text-sm font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/20 hover:shadow-lg hover:shadow-primary/30 transition duration-200 cursor-pointer flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t("forgotPassword.reset.submitting")}</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4" />
              <span>{t("forgotPassword.reset.submit")}</span>
            </>
          )}
        </Button>
      </form>
    </div>
  )
}
