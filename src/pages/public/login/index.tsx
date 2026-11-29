import { useState, useEffect, type FormEvent, type ReactNode } from "react"
import {
  ArrowLeft,
  ArrowUpRight,
  Mail,
  Lock,
  LogIn,
  UserPlus,
  User,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react"
import { useLocation, useNavigate, useSearchParams, Link } from "react-router-dom"
import { Trans, useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { authApi } from "@/services"
import { useAuthStore } from "@/stores/auth-store"
import { getAuthErrorMessage } from "@/lib/errorHandler"
import { getDefaultRouteForRole } from "@/constants"
import { BrandSlogan } from "@/components/custom/BrandSlogan"
import { LanguageSwitcher } from "@/components/layout/language-switcher"
import { AuthShowcase } from "./components/auth-showcase"

type LoginLocationState = {
  from?: {
    pathname?: string
  }
  email?: string
  successMessage?: string
}

type AuthMode = "login" | "register"

type RegisterValidationKey =
  | "validation.fullNameRequired"
  | "validation.emailRequired"
  | "validation.passwordMinLength"
  | "validation.passwordMismatch"

function resolveAuthMode(pathname: string, searchParams: URLSearchParams): AuthMode {
  const isRegister =
    pathname === "/register" ||
    searchParams.get("tab") === "register" ||
    searchParams.get("mode") === "register"
  return isRegister ? "register" : "login"
}

function validateRegisterFields(
  fullName: string,
  email: string,
  password: string,
  confirmPassword: string
): RegisterValidationKey | null {
  if (!fullName) return "validation.fullNameRequired"
  if (!email) return "validation.emailRequired"
  if (password.length < 8) return "validation.passwordMinLength"
  if (password !== confirmPassword) return "validation.passwordMismatch"
  return null
}

async function performRegisterAndAutoLogin(payload: {
  fullName: string
  email: string
  password: string
}) {
  await authApi.register(payload)
  try {
    const loginResponse = await authApi.login({
      email: payload.email,
      password: payload.password,
    })
    return { autoLoggedIn: true as const, data: loginResponse.data }
  } catch {
    return { autoLoggedIn: false as const }
  }
}

function AuthTopHeader() {
  const { t } = useTranslation("auth")
  return (
    <header className="relative top-0 left-0 right-0 p-4 sm:p-6 z-20 flex items-center justify-between max-w-7xl mx-auto w-full">
      <Link to="/" className="flex items-center gap-2.5 group">
        <img
          src="/logo.png"
          alt="HealthSense Logo"
          className="w-10 h-10 object-contain rounded-xl group-hover:scale-105 transition-transform duration-300 shrink-0"
        />
        <div className="flex flex-col">
          <span className="text-xl font-black text-slate-900 tracking-tight font-heading">HealthSense</span>
          <BrandSlogan className="text-[11px] text-slate-500 font-medium hidden sm:block -mt-0.5" />
        </div>
      </Link>

      <div className="flex items-center gap-2">
        <LanguageSwitcher />
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900 bg-white/80 hover:bg-white border border-slate-200 shadow-2xs transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t("header.backHome")}</span>
        </Link>
      </div>
    </header>
  )
}

function AuthModeTabs({ mode, onSwitchMode }: { mode: AuthMode; onSwitchMode: (mode: AuthMode) => void }) {
  const { t } = useTranslation("auth")
  return (
    <div className="flex bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/80 mb-6">
      <button
        type="button"
        onClick={() => onSwitchMode("login")}
        className={cn(
          "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer",
          mode === "login" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
        )}
      >
        <LogIn className={cn("w-4 h-4", mode === "login" ? "text-primary-600" : "text-slate-400")} />
        <span>{t("tabs.login")}</span>
      </button>

      <button
        type="button"
        onClick={() => onSwitchMode("register")}
        className={cn(
          "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer",
          mode === "register" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
        )}
      >
        <UserPlus className={cn("w-4 h-4", mode === "register" ? "text-primary-600" : "text-slate-400")} />
        <span>{t("tabs.register")}</span>
      </button>
    </div>
  )
}

function AuthFeedbackBanners({
  errorMessage,
  successMessage,
}: {
  errorMessage: string
  successMessage: string
}) {
  return (
    <>
      {errorMessage && (
        <div className="mb-4 p-3 rounded-xl bg-danger-50 border border-danger-200 text-danger-700 text-xs font-bold flex items-center gap-2.5 shadow-2xs animate-in fade-in zoom-in-95 duration-200">
          <AlertCircle className="w-4 h-4 text-danger-600 shrink-0" />
          <span className="leading-normal flex-1">{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="mb-4 p-3 rounded-xl bg-success-50 border border-success-200 text-success-700 text-xs font-bold flex items-center gap-2.5 shadow-2xs animate-in fade-in zoom-in-95 duration-200">
          <CheckCircle2 className="w-4 h-4 text-success-600 shrink-0" />
          <span className="leading-normal flex-1">{successMessage}</span>
        </div>
      )}
    </>
  )
}

function AuthPasswordField({
  id,
  label,
  labelRight,
  autoComplete,
  value,
  placeholder,
  minLength,
  show,
  onChange,
  onToggleShow,
}: {
  id: string
  label: string
  labelRight?: ReactNode
  autoComplete: string
  value: string
  placeholder: string
  minLength?: number
  show: boolean
  onChange: (value: string) => void
  onToggleShow: () => void
}) {
  const { t } = useTranslation("auth")
  return (
    <div className="space-y-1.5">
      {labelRight ? (
        <div className="flex items-center justify-between ml-1 mr-1">
          <Label htmlFor={id} className="text-xs font-bold text-slate-700 font-heading">
            {label}
          </Label>
          {labelRight}
        </div>
      ) : (
        <Label htmlFor={id} className="text-xs font-bold text-slate-700 ml-1 font-heading">
          {label}
        </Label>
      )}
      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          placeholder={placeholder}
          minLength={minLength}
          className="w-full pl-10 pr-10 rounded-xl h-11 bg-slate-50/70 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:border-transparent transition text-xs sm:text-sm font-medium shadow-2xs hover:border-slate-300"
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer p-1"
          tabIndex={-1}
          aria-label={show ? t("password.hide") : t("password.show")}
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  )
}

function LoginFormView({
  email,
  password,
  showPassword,
  isSubmitting,
  onEmailChange,
  onPasswordChange,
  onToggleShowPassword,
  onSubmit,
}: {
  email: string
  password: string
  showPassword: boolean
  isSubmitting: boolean
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onToggleShowPassword: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { t } = useTranslation("auth")
  return (
    <form className="flex flex-col gap-4 w-full" onSubmit={onSubmit}>
      <div className="space-y-1.5">
        <Label htmlFor="login-email" className="text-xs font-bold text-slate-700 ml-1 font-heading">
          {t("login.emailLabel")}
        </Label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            required
            placeholder={t("login.emailPlaceholder")}
            className="w-full pl-10 rounded-xl h-11 bg-slate-50/70 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:border-transparent transition text-xs sm:text-sm font-medium shadow-2xs hover:border-slate-300"
          />
        </div>
      </div>

      <AuthPasswordField
        id="login-password"
        label={t("login.passwordLabel")}
        labelRight={
          <Link
            to="/forgot-password"
            className="text-xs font-bold text-primary-600 hover:text-primary-700 hover:underline transition cursor-pointer font-sans"
          >
            {t("login.forgotPassword")}
          </Link>
        }
        autoComplete="current-password"
        value={password}
        placeholder="••••••••"
        show={showPassword}
        onChange={onPasswordChange}
        onToggleShow={onToggleShowPassword}
      />

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-xl h-11 mt-2 text-sm font-bold bg-gradient-brand hover:opacity-95 text-white shadow-md shadow-primary-600/25 hover:shadow-lg hover:shadow-primary-600/35 hover:-translate-y-0.5 active:translate-y-0 transition duration-200 cursor-pointer font-heading"
      >
        {isSubmitting ? (
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t("login.submitting")}</span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1.5">
            <span>{t("login.submit")}</span>
            <ArrowUpRight className="w-4 h-4" />
          </div>
        )}
      </Button>
    </form>
  )
}

function RegisterFormView({
  fullName,
  email,
  password,
  confirmPassword,
  showPassword,
  showConfirmPassword,
  isSubmitting,
  onFullNameChange,
  onEmailChange,
  onPasswordChange,
  onConfirmPasswordChange,
  onToggleShowPassword,
  onToggleShowConfirmPassword,
  onSubmit,
}: {
  fullName: string
  email: string
  password: string
  confirmPassword: string
  showPassword: boolean
  showConfirmPassword: boolean
  isSubmitting: boolean
  onFullNameChange: (value: string) => void
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onConfirmPasswordChange: (value: string) => void
  onToggleShowPassword: () => void
  onToggleShowConfirmPassword: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { t } = useTranslation("auth")
  return (
    <form className="flex flex-col gap-3.5 w-full" onSubmit={onSubmit}>
      <div className="space-y-1.5">
        <Label htmlFor="register-name" className="text-xs font-bold text-slate-700 ml-1 font-heading">
          {t("register.fullNameLabel")}
        </Label>
        <div className="relative">
          <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="register-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(event) => onFullNameChange(event.target.value)}
            required
            placeholder={t("register.fullNamePlaceholder")}
            className="w-full pl-10 rounded-xl h-11 bg-slate-50/70 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:border-transparent transition text-xs sm:text-sm font-medium shadow-2xs hover:border-slate-300"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-email" className="text-xs font-bold text-slate-700 ml-1 font-heading">
          {t("register.emailLabel")}
        </Label>
        <div className="relative">
          <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            id="register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            required
            placeholder={t("register.emailPlaceholder")}
            className="w-full pl-10 rounded-xl h-11 bg-slate-50/70 border border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:border-transparent transition text-xs sm:text-sm font-medium shadow-2xs hover:border-slate-300"
          />
        </div>
      </div>

      <AuthPasswordField
        id="register-password"
        label={t("register.passwordLabel")}
        autoComplete="new-password"
        value={password}
        placeholder={t("register.passwordPlaceholder")}
        minLength={8}
        show={showPassword}
        onChange={onPasswordChange}
        onToggleShow={onToggleShowPassword}
      />

      <AuthPasswordField
        id="register-confirm-password"
        label={t("register.confirmPasswordLabel")}
        autoComplete="new-password"
        value={confirmPassword}
        placeholder={t("register.confirmPasswordPlaceholder")}
        minLength={8}
        show={showConfirmPassword}
        onChange={onConfirmPasswordChange}
        onToggleShow={onToggleShowConfirmPassword}
      />

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-xl h-11 mt-2 text-sm font-bold bg-gradient-brand hover:opacity-95 text-white shadow-md shadow-primary-600/25 hover:shadow-lg hover:shadow-primary-600/35 hover:-translate-y-0.5 active:translate-y-0 transition duration-200 cursor-pointer font-heading"
      >
        {isSubmitting ? (
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t("register.submitting")}</span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1.5">
            <span>{t("register.submit")}</span>
            <UserPlus className="w-4 h-4" />
          </div>
        )}
      </Button>

      <p className="text-[11px] text-slate-400 text-center leading-relaxed mt-1">
        <Trans
          t={t}
          i18nKey="register.termsNotice"
          components={{
            termsLink: <Link to="/terms" target="_blank" className="text-primary-600 font-bold hover:underline" />,
          }}
        />
      </p>
    </form>
  )
}

function AuthModeFootnote({ mode, onSwitchMode }: { mode: AuthMode; onSwitchMode: (mode: AuthMode) => void }) {
  const { t } = useTranslation("auth")
  const isLogin = mode === "login"
  return (
    <div className="mt-6 pt-5 border-t border-slate-100 text-center">
      <p className="text-xs text-slate-500 font-sans">
        {isLogin ? t("login.noAccount") : t("register.hasAccount")}{" "}
        <button
          type="button"
          onClick={() => onSwitchMode(isLogin ? "register" : "login")}
          className="font-bold text-primary-600 hover:text-primary-700 hover:underline cursor-pointer transition-colors"
        >
          {isLogin ? t("login.registerNow") : t("register.loginNow")}
        </button>
      </p>
    </div>
  )
}

export default function LoginPage() {
  const { t } = useTranslation("auth")
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const setAuthenticatedSession = useAuthStore((state) => state.setAuthenticatedSession)

  const mode = resolveAuthMode(location.pathname, searchParams)
  const state = location.state as LoginLocationState | null
  const redirectTo = state?.from?.pathname ?? "/app/general/dashboard"

  const [loginEmail, setLoginEmail] = useState(state?.email || searchParams.get("email") || "")
  const [loginPassword, setLoginPassword] = useState("")
  const [showLoginPassword, setShowLoginPassword] = useState(false)

  const [registerFullName, setRegisterFullName] = useState("")
  const [registerEmail, setRegisterEmail] = useState("")
  const [registerPassword, setRegisterPassword] = useState("")
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState("")
  const [showRegisterPassword, setShowRegisterPassword] = useState(false)
  const [showRegisterConfirmPassword, setShowRegisterConfirmPassword] = useState(false)

  const [errorMessage, setErrorMessage] = useState("")
  const [successMessage, setSuccessMessage] = useState(state?.successMessage || "")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const prefillEmail = state?.email || searchParams.get("email")
    if (prefillEmail) setLoginEmail(prefillEmail)
    if (state?.successMessage) setSuccessMessage(state.successMessage)
  }, [state, searchParams])

  const handleSwitchMode = (newMode: AuthMode) => {
    setErrorMessage("")
    setSuccessMessage("")
    navigate(newMode === "register" ? "/register" : "/login")
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage("")
    setSuccessMessage("")
    setIsSubmitting(true)

    try {
      const response = await authApi.login({
        email: loginEmail.trim(),
        password: loginPassword,
      })
      setAuthenticatedSession(response.data.accessToken, response.data.userSession)
      const destination = state?.from?.pathname ?? getDefaultRouteForRole(response.data.userSession?.role)
      navigate(destination, { replace: true })
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleRegisterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage("")
    setSuccessMessage("")

    const fullName = registerFullName.trim()
    const email = registerEmail.trim()
    const validationKey = validateRegisterFields(fullName, email, registerPassword, registerConfirmPassword)
    if (validationKey) {
      setErrorMessage(t(validationKey))
      return
    }

    setIsSubmitting(true)
    try {
      const result = await performRegisterAndAutoLogin({ fullName, email, password: registerPassword })
      if (result.autoLoggedIn) {
        setAuthenticatedSession(result.data.accessToken, result.data.userSession)
        navigate(redirectTo, { replace: true })
        return
      }
      setLoginEmail(email)
      setLoginPassword("")
      navigate("/login", {
        state: { ...state, email, successMessage: t("register.success") },
        replace: true,
      })
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen app-canvas text-slate-900 font-sans flex flex-col justify-between relative overflow-hidden selection:bg-primary-500/20">
      <AuthTopHeader />

      <div className="relative z-10 mx-auto my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[1.1fr_minmax(0,28rem)] lg:gap-12">
        <AuthShowcase />
        <div className="flex w-full max-w-md flex-col items-center justify-self-center lg:justify-self-end">
          <div className="w-full bg-white rounded-3xl p-7 sm:p-9 shadow-[0_20px_60px_-15px_rgba(15,23,42,0.08)] border border-slate-200/80 relative transition duration-300">
            <AuthModeTabs mode={mode} onSwitchMode={handleSwitchMode} />

            <div className="flex flex-col items-center text-center mb-6">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight font-heading uppercase">
                {mode === "login" ? t("login.title") : t("register.title")}
              </h2>
              <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 font-sans">
                {mode === "login" ? t("login.subtitle") : t("register.subtitle")}
              </p>
            </div>

            <AuthFeedbackBanners errorMessage={errorMessage} successMessage={successMessage} />

            {mode === "login" ? (
              <LoginFormView
                email={loginEmail}
                password={loginPassword}
                showPassword={showLoginPassword}
                isSubmitting={isSubmitting}
                onEmailChange={setLoginEmail}
                onPasswordChange={setLoginPassword}
                onToggleShowPassword={() => setShowLoginPassword((prev) => !prev)}
                onSubmit={handleLoginSubmit}
              />
            ) : (
              <RegisterFormView
                fullName={registerFullName}
                email={registerEmail}
                password={registerPassword}
                confirmPassword={registerConfirmPassword}
                showPassword={showRegisterPassword}
                showConfirmPassword={showRegisterConfirmPassword}
                isSubmitting={isSubmitting}
                onFullNameChange={setRegisterFullName}
                onEmailChange={setRegisterEmail}
                onPasswordChange={setRegisterPassword}
                onConfirmPasswordChange={setRegisterConfirmPassword}
                onToggleShowPassword={() => setShowRegisterPassword((prev) => !prev)}
                onToggleShowConfirmPassword={() => setShowRegisterConfirmPassword((prev) => !prev)}
                onSubmit={handleRegisterSubmit}
              />
            )}

            <AuthModeFootnote mode={mode} onSwitchMode={handleSwitchMode} />
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-xs text-slate-400">
        {t("footer.copyright", { year: new Date().getFullYear() })}
      </footer>
    </div>
  )
}
