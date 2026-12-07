import { Link } from "react-router-dom"
import { Mic, MicOff, Phone, PhoneOff, Volume2, Loader2, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { callDuration, isLiveCall, type VoiceCall } from "@/types/consultation-call"
import type { CallMediaState } from "./livekit-room-session"

interface PanelProps {
  call: VoiceCall
  userId?: string | number
  role?: string
  now: number
  mediaState: CallMediaState
  muted: boolean
  playbackBlocked: boolean
  busy: boolean
  error: string
  onAction: (kind: "accept" | "reject" | "end") => void
  onJoin: () => void
  onToggleMic: () => void
  onEnableAudio: () => void
  onDismiss: () => void
}

function getPanelView({ call, userId, role, mediaState, now }: PanelProps) {
  const incoming = call.status === "RINGING" && String(userId) === call.calleeId
  const live = isLiveCall(call)
  const remaining = Math.max(0, Math.ceil((Date.parse(call.ringingExpiresAt) - now) / 1000))
  let elapsed = ""
  if (call.status === "RINGING") elapsed = `${remaining}s`
  else if (call.status === "ACTIVE" && call.startedAt) elapsed = callDuration((now - Date.parse(call.startedAt)) / 1000)
  else if (!live && call.durationSeconds > 0) elapsed = callDuration(call.durationSeconds)
  return {
    incoming, live, remaining, elapsed,
    joinable: live && call.status !== "RINGING" && ["idle", "disconnected"].includes(mediaState),
    sessionPath: `/app/${role === "DOCTOR" ? "management/doctor/consultations" : "general/consultations"}/${call.sessionId}`,
  }
}

function CallControls(props: PanelProps & { view: ReturnType<typeof getPanelView> }) {
  const { t } = useTranslation("voiceCall")
  const { view, call, busy, muted, mediaState, playbackBlocked, onAction, onJoin, onToggleMic, onEnableAudio } = props
  if (!view.live) return null
  if (view.incoming) return <div className="flex flex-wrap gap-2">
    <Button disabled={busy || view.remaining === 0} onClick={() => onAction("accept")} className="bg-success-600 text-white hover:bg-success-700"><Phone className="h-4 w-4" /><span>{t("accept")}</span></Button>
    <Button disabled={busy} variant="outline" onClick={() => onAction("reject")}>{t("reject")}</Button>
  </div>
  return <div className="flex flex-wrap gap-2">
    <Button variant="destructive" disabled={busy} onClick={() => onAction("end")}><PhoneOff className="h-4 w-4" />{t(call.status === "RINGING" ? "cancel" : "end")}</Button>
    {view.joinable && <Button disabled={busy} variant="outline" onClick={onJoin}>{t("join")}</Button>}
    {mediaState === "connected" && <Button variant="outline" disabled={busy} onClick={onToggleMic}>
      {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{t(muted ? "unmute" : "mute")}</Button>}
    {mediaState === "connecting" && <span className="inline-flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />{t("connecting")}</span>}
    {playbackBlocked && <Button variant="outline" onClick={onEnableAudio}><Volume2 className="h-4 w-4" />{t("enableAudio")}</Button>}
  </div>
}

/** Non-modal controls: users can still navigate and chat during a call. */
export function VoiceCallPanel(props: PanelProps) {
  const { t } = useTranslation("voiceCall")
  const view = getPanelView(props)
  const { call, mediaState, error, onDismiss } = props
  return <aside aria-label={t(view.incoming ? "incoming" : "title")}
    className="fixed right-3 top-20 z-[70] w-[min(360px,calc(100vw-24px))] rounded-2xl border border-primary-200 bg-white p-5 text-slate-900 shadow-2xl" aria-live="polite">
    <div className="mb-3 flex items-center gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700"><Phone className={view.incoming ? "h-5 w-5 animate-pulse" : "h-5 w-5"} /></span>
      <div className="min-w-0 flex-1"><h2 className="font-semibold">{t(view.incoming ? "incoming" : "title")}</h2>
        <Link to={view.sessionPath} className="block truncate text-xs text-primary-700 underline">{t("session", { id: call.sessionId })}</Link></div>
      {!view.live && <Button variant="ghost" size="icon" aria-label={t("close")} onClick={onDismiss}><X className="h-4 w-4" /></Button>}
    </div>
    <p className="mb-3 text-sm text-slate-600">{t(`status.${call.status}`)}{view.elapsed && ` · ${view.elapsed}`}</p>
    {mediaState === "reconnecting" && <p className="mb-2 text-sm text-warning-700">{t("reconnecting")}</p>}
    {error && <p role="alert" className="mb-3 text-sm text-danger-700">{error}</p>}
    <CallControls {...props} view={view} />
  </aside>
}
