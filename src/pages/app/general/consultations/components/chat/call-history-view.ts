import type { ConsultationMessageItem } from "@/types/consultation"

export interface CallHistoryProps {
  message: ConsultationMessageItem
  currentUserId?: string | number
  isDoctor: boolean
  isMember: boolean
}

export function getCallHistoryView({ message, currentUserId, isDoctor, isMember }: CallHistoryProps) {
  // System messages retain the real caller's ID; do not infer direction from their SYSTEM role.
  const outgoing = currentUserId != null && String(message.senderId) === String(currentUserId)
  const missed = message.callStatus === "MISSED"
  const unavailable = ["REJECTED", "CANCELLED", "FAILED"].includes(message.callStatus ?? "")
  const duration = message.callDurationSeconds ?? 0
  return {
    alignment: outgoing ? "justify-end" : "justify-start",
    cardClass: missed && !outgoing ? "border-danger-100 bg-danger-50/60" : outgoing ? "border-primary-100 bg-primary-50/60" : "border-border bg-background",
    iconClass: missed ? "bg-danger-100 text-danger-700" : unavailable ? "bg-slate-100 text-slate-500" : "bg-primary-100 text-primary-700",
    icon: missed ? "missed" : unavailable ? "off" : outgoing ? "outgoing" : "incoming",
    titleClass: missed && !outgoing ? "text-danger-800" : "text-foreground",
    statusClass: missed ? "font-medium text-danger-700" : "text-muted-foreground",
    titleKey: outgoing ? "historyCard.outgoing" : "historyCard.incoming",
    peerKey: isDoctor ? "historyCard.member" : isMember ? "historyCard.doctor" : "historyCard.peer",
    directionKey: outgoing ? "historyCard.to" : "historyCard.from",
    duration: message.callStatus === "ENDED" && duration > 0 ? duration : null,
    statusKey: `historyCard.status.${message.callStatus}.${outgoing ? "outgoing" : "incoming"}`,
  }
}
