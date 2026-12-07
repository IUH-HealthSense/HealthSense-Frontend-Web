export type VoiceCallStatus = "RINGING" | "CONNECTING" | "ACTIVE" | "REJECTED" | "MISSED" | "CANCELLED" | "ENDED" | "FAILED"
export interface VoiceCall {
  id: string
  sessionId: string
  callerId: string
  calleeId: string
  status: VoiceCallStatus
  createdAt: string
  ringingExpiresAt: string
  acceptedAt: string | null
  startedAt: string | null
  endedAt: string | null
  endReason: string | null
  durationSeconds: number
}
export const isLiveCall = (call: VoiceCall) => ["RINGING", "CONNECTING", "ACTIVE"].includes(call.status)
export function callDuration(seconds: number) {
  const value = Math.max(0, Math.floor(seconds))
  return `${Math.floor(value / 60).toString().padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`
}

/** Delayed polling/WS responses must not revive an ended call or replace a newer call. */
export function mergeVoiceCall(current: VoiceCall | null, incoming: VoiceCall): VoiceCall {
  if (!current) return incoming
  if (current.id !== incoming.id) return Date.parse(current.createdAt) > Date.parse(incoming.createdAt) ? current : incoming
  const rank = (value: VoiceCallStatus) => value === "RINGING" ? 0 : value === "CONNECTING" ? 1 : value === "ACTIVE" ? 2 : 3
  return rank(current.status) > rank(incoming.status) ? current : incoming
}
