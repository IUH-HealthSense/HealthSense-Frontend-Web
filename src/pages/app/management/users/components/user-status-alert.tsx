import { AlertCircle, CheckCircle2 } from "lucide-react"

interface UserStatusAlertProps {
  alert: { type: "success" | "error"; text: string } | null
  onDismiss: () => void
}

export function UserStatusAlert({ alert, onDismiss }: UserStatusAlertProps) {
  if (!alert) return null

  const isSuccess = alert.type === "success"
  const toneClassName = isSuccess
    ? "bg-success-50 border-success-200 text-success-900 shadow-3xs shadow-success-500/10"
    : "bg-danger-50 border-danger-200 text-danger-900 shadow-3xs shadow-danger-500/10"

  return (
    <div
      className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between transition ${toneClassName}`}
    >
      <div className="flex items-center gap-3">
        {isSuccess ? (
          <CheckCircle2 className="w-5 h-5 text-success-600 shrink-0" />
        ) : (
          <AlertCircle className="w-5 h-5 text-danger-600 shrink-0" />
        )}
        <span>{alert.text}</span>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="text-slate-400 hover:text-slate-700 font-extrabold px-2 cursor-pointer"
      >
        ✕
      </button>
    </div>
  )
}
