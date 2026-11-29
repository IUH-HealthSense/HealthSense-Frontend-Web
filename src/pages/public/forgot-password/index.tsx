import { useState, useEffect } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { useTranslation } from "react-i18next"

import { RequestOtpForm } from "@/pages/public/forgot-password/components/request-otp-form"
import { VerifyOtpForm } from "@/pages/public/forgot-password/components/verify-otp-form"
import { ResetPasswordForm } from "@/pages/public/forgot-password/components/reset-password-form"
import { BrandSlogan } from "@/components/custom/BrandSlogan"
import { LIFESTYLE_ART } from "@/components/illustrations/lifestyle-art"

type Step = "request" | "verify" | "reset" | "success"

export default function ForgotPasswordPage() {
  const { t } = useTranslation("auth")
  const location = useLocation()
  const navigate = useNavigate()

  // State Handling as specified by enterprise rules (memory-only token strategy)
  const [step, setStep] = useState<Step>(() => {
    if (location.pathname === "/forgot-password/verify") return "verify"
    if (location.pathname === "/reset-password") return "reset"
    return "request"
  })
  const [email, setEmail] = useState<string>("")
  const [, setOtp] = useState<string>("")
  const [resetToken, setResetToken] = useState<string>("")
  const [loading] = useState<boolean>(false)
  const [error] = useState<string | null>(null)

  // Derive active step safely without side-effect setState cascades:
  let activeStep = step
  if (step === "verify" && !email) activeStep = "request"
  if (step === "reset" && !resetToken) activeStep = "request"

  // Security & Route sync: if accessing verify or reset without in-memory state, return to request route
  useEffect(() => {
    if ((location.pathname === "/forgot-password/verify" || step === "verify") && !email) {
      if (location.pathname !== "/forgot-password") navigate("/forgot-password", { replace: true })
      return
    }
    if ((location.pathname === "/reset-password" || step === "reset") && !resetToken && step !== "success") {
      if (location.pathname !== "/forgot-password") navigate("/forgot-password", { replace: true })
      return
    }
  }, [location.pathname, email, resetToken, navigate, step])

  const handleRequestSuccess = (verifiedEmail: string) => {
    setEmail(verifiedEmail)
    setStep("verify")
    navigate("/forgot-password/verify", { replace: true })
  }

  const handleVerifySuccess = (token: string, verifiedOtpCode: string) => {
    setResetToken(token)
    setOtp(verifiedOtpCode)
    setStep("reset")
    navigate("/reset-password", { replace: true })
  }

  const handleVerifyBack = () => {
    setStep("request")
    navigate("/forgot-password", { replace: true })
  }

  const handleTokenExpired = () => {
    setResetToken("")
    setStep("request")
    navigate("/forgot-password", { replace: true })
  }

  const handleResetComplete = () => {
    setResetToken("") // Clear sensitive token immediately upon completion
    setStep("success")
    // Keep URL on /reset-password for success state
  }

  return (
    <div className="min-h-screen app-canvas text-foreground font-sans overflow-x-hidden flex flex-col relative selection:bg-primary/20">
      {/* Header Navigation — đồng bộ giao diện sáng cùng trang Đăng nhập */}
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-6 pb-4 z-50 relative">
        <nav className="relative w-full px-5 py-3 flex items-center justify-between max-w-7xl mx-auto bg-white/90 rounded-full shadow-xs border border-border/90 backdrop-blur-md">
          <button
            type="button"
            onClick={() => navigate("/", { replace: false })}
            className="flex items-center gap-2.5 cursor-pointer group transition-opacity hover:opacity-90 text-left"
          >
            <img
              src="/logo.png"
              alt="HealthSense Logo"
              className="w-10 h-10 object-contain rounded-xl group-hover:scale-105 transition-transform shrink-0"
            />
            <div className="flex flex-col">
              <span className="text-xl font-black font-heading text-slate-900 tracking-tight">HealthSense</span>
              <BrandSlogan className="text-[11px] text-slate-500 font-medium hidden sm:block -mt-0.5" />
            </div>
          </button>

          <div className="flex items-center gap-4 text-sm font-semibold">
            <button
              onClick={() => navigate("/login")}
              className="bg-gradient-brand text-white hover:opacity-95 transition-opacity px-5 py-2 rounded-full shadow-sm font-bold flex items-center gap-2 cursor-pointer text-xs sm:text-sm"
            >
              {t("forgotPassword.signIn")}
            </button>
          </div>
        </nav>
      </div>

      {/* Main Content Card Container */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 pb-16 pt-4">
        <div className="w-full max-w-[460px] bg-white rounded-[2rem] shadow-card border border-border/90 p-6 sm:p-8 relative overflow-hidden">
          <div className="mb-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50 p-2">
            <img
              src={LIFESTYLE_ART.familySleepPeace}
              alt="HealthSense"
              className="aspect-[16/7] w-full rounded-xl object-cover"
            />
          </div>

          {activeStep === "request" && (
            <RequestOtpForm initialEmail={email} onSuccess={handleRequestSuccess} />
          )}

          {activeStep === "verify" && (
            <VerifyOtpForm
              email={email}
              onSuccess={handleVerifySuccess}
              onBack={handleVerifyBack}
            />
          )}

          {(activeStep === "reset" || activeStep === "success") && (
            <ResetPasswordForm
              resetToken={resetToken}
              email={email}
              onComplete={handleResetComplete}
              onTokenExpired={handleTokenExpired}
              isCompleted={activeStep === "success"}
            />
          )}

          {/* Reserved area for general loading or state display if needed */}
          {loading && <div className="text-center text-xs text-slate-400 mt-2">{t("forgotPassword.processing")}</div>}
          {error && <div className="text-center text-xs text-danger-500 mt-2">{error}</div>}
        </div>

        {/* Debug / Info notice */}
        <div className="text-center mt-6 text-slate-400 text-xs max-w-sm">
          {t("forgotPassword.securityNotice")}
        </div>
      </main>
    </div>
  )
}
