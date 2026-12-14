import { Check, Loader2, CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { ConsultationMessageItem } from "@/types/consultation"

export function MessageDeliveryStatus({ message, onRetry }: {
  message: ConsultationMessageItem
  onRetry?: (clientMessageId: string) => void
}) {
  const { t } = useTranslation("consultation")
  const state = message.deliveryState || "sent"
  const needsAttention = state === "failed" || state === "unverified"
  const Icon = state === "sending" ? Loader2 : state === "sent" ? Check : CircleAlert
  return <div className="mt-1 max-w-full space-y-1 text-[11px]">
    <div role="status" className={needsAttention ? "flex items-center gap-1 text-amber-700" : "flex items-center gap-1 text-slate-500"}>
      <Icon aria-hidden="true" className={`h-3 w-3 shrink-0 ${state === "sending" ? "animate-spin" : ""}`} />
      <span>{t(`chat.delivery.${state}`)}</span>
    </div>
    {state === "unverified" && <p className="text-slate-500">{t("chat.delivery.unverifiedHint")}</p>}
    {state === "failed" && message.deliveryError && <p className="text-slate-500">{message.deliveryError}</p>}
    {needsAttention && onRetry && message.clientMessageId && <button type="button"
      className="rounded px-1 py-1 font-semibold text-primary-700 underline underline-offset-2 hover:bg-primary-50 focus-visible:outline-2"
      onClick={() => onRetry(message.clientMessageId!)}>{t("chat.delivery.retry")}</button>}
  </div>
}
