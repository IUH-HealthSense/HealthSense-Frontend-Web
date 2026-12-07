import { PhoneIncoming, PhoneOutgoing, PhoneMissed, PhoneOff } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"
import { formatMessageTime } from "@/lib"
import { callDuration } from "@/types/consultation-call"
import { getCallHistoryView, type CallHistoryProps } from "./call-history-view"

export function CallHistoryCard(props: CallHistoryProps) {
  const { message } = props
  const { t } = useTranslation("voiceCall")
  const view = getCallHistoryView(props)
  const icons = { missed: PhoneMissed, off: PhoneOff, outgoing: PhoneOutgoing, incoming: PhoneIncoming }
  const Icon = icons[view.icon as keyof typeof icons]
  const direction = t(view.directionKey, { peer: t(view.peerKey) })
  const status = view.duration != null
    ? t("historyCard.duration", { duration: callDuration(view.duration) })
    : t(view.statusKey, { defaultValue: message.content ?? "" })

  return <div className={cn("my-2 flex w-full", view.alignment)}>
    <div className={cn("w-72 max-w-[90%] rounded-2xl border p-4 shadow-xs", view.cardClass)}>
      <div className="flex items-center gap-3">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", view.iconClass)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className={cn("text-sm font-semibold", view.titleClass)}>
            {t(view.titleKey)}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{direction}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
        <span className={view.statusClass}>{status}</span>
        <time dateTime={message.createdAt ?? undefined} className="shrink-0 text-muted-foreground">{formatMessageTime(message.createdAt)}</time>
      </div>
    </div>
  </div>
}
