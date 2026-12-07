import { PhoneIncoming, PhoneOutgoing, PhoneMissed, PhoneOff } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"
import { formatMessageTime } from "@/lib"
import { callDuration } from "@/types/consultation-call"
import type { ConsultationMessageItem } from "@/types/consultation"

export function CallHistoryCard({ message, currentUserId, isDoctor, isMember }: {
  message: ConsultationMessageItem
  currentUserId?: string | number
  isDoctor: boolean
  isMember: boolean
}) {
  const { t } = useTranslation("voiceCall")
  // System call messages retain the real caller's ID in senderId.
  const outgoing = currentUserId != null && String(message.senderId) === String(currentUserId)
  const missed = message.callStatus === "MISSED"
  const unavailable = ["REJECTED", "CANCELLED", "FAILED"].includes(message.callStatus ?? "")
  const Icon = missed ? PhoneMissed : unavailable ? PhoneOff : outgoing ? PhoneOutgoing : PhoneIncoming
  const peer = t(isDoctor ? "historyCard.member" : isMember ? "historyCard.doctor" : "historyCard.peer")
  const direction = outgoing ? t("historyCard.to", { peer }) : t("historyCard.from", { peer })
  const duration = message.callDurationSeconds ?? 0
  const status = message.callStatus === "ENDED" && duration > 0
    ? t("historyCard.duration", { duration: callDuration(duration) })
    : t(`historyCard.status.${message.callStatus}.${outgoing ? "outgoing" : "incoming"}`, { defaultValue: message.content ?? "" })

  return <div className={cn("my-2 flex w-full", outgoing ? "justify-end" : "justify-start")}>
    <div className={cn("w-72 max-w-[90%] rounded-2xl border p-4 shadow-xs",
      missed && !outgoing ? "border-danger-100 bg-danger-50/60" : outgoing ? "border-primary-100 bg-primary-50/60" : "border-border bg-background")}>
      <div className="flex items-center gap-3">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
          missed ? "bg-danger-100 text-danger-700" : unavailable ? "bg-slate-100 text-slate-500" : "bg-primary-100 text-primary-700")}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className={cn("text-sm font-semibold", missed && !outgoing ? "text-danger-800" : "text-foreground")}>
            {t(outgoing ? "historyCard.outgoing" : "historyCard.incoming")}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{direction}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
        <span className={missed ? "font-medium text-danger-700" : "text-muted-foreground"}>{status}</span>
        <time dateTime={message.createdAt ?? undefined} className="shrink-0 text-muted-foreground">{formatMessageTime(message.createdAt)}</time>
      </div>
    </div>
  </div>
}
