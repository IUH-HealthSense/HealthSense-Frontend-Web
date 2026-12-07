import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { Client } from "@stomp/stompjs"
import SockJS from "sockjs-client"
import type { Room } from "livekit-client"
import axios from "axios"
import { Mic, MicOff, Phone, PhoneOff, Volume2, Loader2, X } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { env } from "@/config"
import { useAuthStore } from "@/stores/auth-store"
import { parseJsonWithExactIntegers } from "@/lib/json"
import { voiceCallApi } from "@/services/consultation-call.service"
import { callDuration, isLiveCall, mergeVoiceCall, type VoiceCall } from "@/types/consultation-call"
import { VoiceCallContext } from "./voice-call-context"
import { useCallRingtone } from "./use-call-ringtone"

type MediaState = "idle" | "connecting" | "connected" | "reconnecting" | "disconnected"

export function VoiceCallProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation("voiceCall")
  const { toast } = useToast()
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.userSession)
  const userId = user?.userId
  const enabled = Boolean(accessToken && userId && ["MEMBER", "DOCTOR"].includes(user?.role ?? ""))
  const [call, setCall] = useState<VoiceCall | null>(null)
  const [busy, setBusy] = useState(false)
  const [mediaState, setMediaState] = useState<MediaState>("idle")
  const [muted, setMuted] = useState(false)
  const [playbackBlocked, setPlaybackBlocked] = useState(false)
  const [error, setError] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const [clientId] = useState(() => crypto.randomUUID())
  const roomRef = useRef<Room | null>(null)
  const mediaCallId = useRef<string | null>(null)
  const audioRef = useRef<HTMLDivElement>(null)
  const generation = useRef(0)
  const joining = useRef(false)
  const actionLock = useRef(false)
  const intent = useRef(new Set<string>())
  const attempted = useRef(new Set<string>())
  const dismissed = useRef(new Set<string>())
  const revision = useRef(0)
  const startRequest = useRef<{ sessionId: string; requestId: string } | null>(null)
  useCallRingtone(enabled ? call : null)

  const describeError = useCallback((failure: unknown) => {
    if (axios.isAxiosError<{ message?: string }>(failure) && failure.response?.data.message) return failure.response.data.message
    if (failure instanceof DOMException && ["NotAllowedError", "SecurityError"].includes(failure.name)) return t("microphoneDenied")
    if (failure instanceof DOMException && failure.name === "NotFoundError") return t("microphoneMissing")
    return t("connectionError")
  }, [t])

  const applyCall = useCallback((next: VoiceCall) => {
    revision.current += 1
    setNow(Date.now())
    if (!dismissed.current.has(next.id)) setCall((previous) => mergeVoiceCall(previous, next))
  }, [])

  const disconnect = useCallback(() => {
    generation.current += 1
    const room = roomRef.current
    roomRef.current = null
    mediaCallId.current = null
    if (room) void room.disconnect()
    audioRef.current?.replaceChildren()
    setMediaState("idle")
    setMuted(false)
    setPlaybackBlocked(false)
  }, [])

  useEffect(() => {
    if (!enabled) return
    let active = true
    let inFlight = false
    const sync = async () => {
      if (inFlight) return
      inFlight = true
      const before = revision.current
      try {
        const response = await voiceCallApi.current()
        if (!active) return
        if (response.data) applyCall(response.data)
        else if (before === revision.current) setCall((previous) => previous && isLiveCall(previous) ? null : previous)
      } catch { /* WebSocket and subsequent polls recover temporary failures. */ }
      finally { inFlight = false }
    }
    const client = new Client({
      reconnectDelay: 4000,
      connectHeaders: { Authorization: `Bearer ${accessToken}` },
      webSocketFactory: () => new SockJS(`${env.API_BASE_URL}/ws/consultations`),
      onConnect: () => {
        client.subscribe(`/queue/consultation-calls/${userId}`, (frame) => {
          try {
            const parsed = parseJsonWithExactIntegers<{ data: VoiceCall }>(frame.body)
            if (active && parsed.data?.id) applyCall(parsed.data)
          } catch { /* Polling remains available if a frame cannot be read. */ }
        })
        void sync()
      },
    })
    client.activate()
    void sync()
    const timer = window.setInterval(() => void sync(), 4000)
    return () => { active = false; window.clearInterval(timer); void client.deactivate() }
  }, [enabled, accessToken, userId, applyCall])

  useEffect(() => () => disconnect(), [enabled, disconnect])

  useEffect(() => {
    if (!call || !isLiveCall(call)) disconnect()
  }, [call, disconnect])

  useEffect(() => {
    if (!call || !enabled) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [call, enabled])

  const connect = useCallback(async (target: VoiceCall) => {
    if (joining.current || roomRef.current || !isLiveCall(target) || target.status === "RINGING") return
    joining.current = true
    const version = generation.current
    setError("")
    setMediaState("connecting")
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("Microphone unavailable", "SecurityError")
      const [{ Room, RoomEvent, Track, ConnectionState }, response] = await Promise.all([
        import("livekit-client"), voiceCallApi.token(target.id, clientId),
      ])
      if (version !== generation.current) return
      const room = new Room({ audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      const connectedRoom = room
      let microphoneReady = false
      roomRef.current = room
      mediaCallId.current = target.id
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio && roomRef.current === connectedRoom) audioRef.current?.appendChild(track.attach())
      })
      room.on(RoomEvent.TrackUnsubscribed, (track) => { track.detach().forEach((element) => element.remove()) })
      room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
        if (roomRef.current === connectedRoom) setPlaybackBlocked(!connectedRoom.canPlaybackAudio)
      })
      room.on(RoomEvent.ConnectionStateChanged, (state) => {
        if (roomRef.current !== connectedRoom) return
        if (state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting) setMediaState("reconnecting")
        if (state === ConnectionState.Connected && microphoneReady) setMediaState("connected")
      })
      room.on(RoomEvent.Disconnected, () => {
        if (roomRef.current !== connectedRoom) return
        roomRef.current = null
        mediaCallId.current = null
        audioRef.current?.replaceChildren()
        setMediaState("disconnected")
      })
      await room.connect(response.data.url, response.data.token)
      if (version !== generation.current) { await room.disconnect(); return }
      await room.localParticipant.setMicrophoneEnabled(true)
      if (version !== generation.current || roomRef.current !== room) { await room.disconnect(); return }
      microphoneReady = true
      setMuted(false)
      setMediaState("connected")
      try { await room.startAudio() } catch { setPlaybackBlocked(true) }
      const heartbeat = await voiceCallApi.heartbeat(target.id, clientId)
      applyCall(heartbeat.data)
    } catch (failure) {
      if (version === generation.current) {
        disconnect()
        setError(describeError(failure))
      }
    } finally {
      joining.current = false
    }
  }, [applyCall, clientId, describeError, disconnect])

  useEffect(() => {
    if (call && isLiveCall(call) && call.status !== "RINGING" && intent.current.has(call.id) && !attempted.current.has(call.id)) {
      attempted.current.add(call.id)
      void connect(call)
    }
  }, [call, connect])

  const heartbeatCallId = call?.id
  useEffect(() => {
    if (!heartbeatCallId || mediaState !== "connected") return
    const id = heartbeatCallId
    const timer = window.setInterval(() => {
      if (mediaCallId.current !== id) return
      void voiceCallApi.heartbeat(id, clientId).then((response) => applyCall(response.data)).catch(() => undefined)
    }, 10000)
    return () => window.clearInterval(timer)
  }, [heartbeatCallId, mediaState, clientId, applyCall])

  const start = useCallback(async (sessionId: string | number) => {
    if (actionLock.current) return
    actionLock.current = true
    setBusy(true)
    setError("")
    try {
      if (startRequest.current?.sessionId !== String(sessionId)) startRequest.current = { sessionId: String(sessionId), requestId: crypto.randomUUID() }
      const response = await voiceCallApi.start(sessionId, startRequest.current.requestId)
      startRequest.current = null
      intent.current.add(response.data.id)
      applyCall(response.data)
    } catch (failure) {
      toast({ variant: "destructive", description: describeError(failure) })
    } finally { actionLock.current = false; setBusy(false) }
  }, [applyCall, describeError, toast])

  const action = async (kind: "accept" | "reject" | "end") => {
    if (!call || actionLock.current) return
    actionLock.current = true
    setBusy(true)
    setError("")
    try {
      const response = await voiceCallApi[kind](call.id)
      if (kind === "accept") intent.current.add(call.id)
      if (kind === "end" || kind === "reject") disconnect()
      applyCall(response.data)
    } catch (failure) { setError(describeError(failure)) }
    finally { actionLock.current = false; setBusy(false) }
  }

  const toggleMic = async () => {
    const room = roomRef.current
    if (!room || busy) return
    setBusy(true)
    try { await room.localParticipant.setMicrophoneEnabled(muted); setMuted(!muted) }
    catch (failure) { setError(describeError(failure)) }
    finally { setBusy(false) }
  }

  const incoming = call?.status === "RINGING" && String(userId) === call.calleeId
  const live = Boolean(call && isLiveCall(call))
  const seconds = call?.startedAt ? (now - Date.parse(call.startedAt)) / 1000 : 0
  const remaining = call ? Math.max(0, Math.ceil((Date.parse(call.ringingExpiresAt) - now) / 1000)) : 0
  const joinable = call && live && call.status !== "RINGING" && ["idle", "disconnected"].includes(mediaState)
  const sessionPath = call ? `/app/${user?.role === "DOCTOR" ? "management/doctor/consultations" : "general/consultations"}/${call.sessionId}` : ""

  return <VoiceCallContext.Provider value={{ call: enabled ? call : null, busy, start }}>
    {children}
    <div ref={audioRef} className="hidden" aria-hidden="true" />
    {enabled && call && <section role="dialog" aria-label={t(incoming ? "incoming" : "title")}
      className="fixed right-3 top-20 z-[70] w-[min(360px,calc(100vw-24px))] rounded-2xl border border-primary-200 bg-white p-5 text-slate-900 shadow-2xl" aria-live="polite">
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700"><Phone className={incoming ? "h-5 w-5 animate-pulse" : "h-5 w-5"} /></span>
        <div className="min-w-0 flex-1"><h2 className="font-semibold">{t(incoming ? "incoming" : "title")}</h2>
          <Link to={sessionPath} className="block truncate text-xs text-primary-700 underline">{t("session", { id: call.sessionId })}</Link></div>
        {!live && <Button variant="ghost" size="icon" aria-label={t("close")} onClick={() => { dismissed.current.add(call.id); setCall(null) }}><X className="h-4 w-4" /></Button>}
      </div>
      <p className="mb-3 text-sm text-slate-600">{t(`status.${call.status}`)}
        {call.status === "RINGING" && ` · ${remaining}s`}
        {call.status === "ACTIVE" && ` · ${callDuration(seconds)}`}
        {!live && call.durationSeconds > 0 && ` · ${callDuration(call.durationSeconds)}`}
      </p>
      {mediaState === "reconnecting" && <p className="mb-2 text-sm text-warning-700">{t("reconnecting")}</p>}
      {error && <p role="alert" className="mb-3 text-sm text-danger-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {incoming && <Button disabled={busy || remaining === 0} onClick={() => void action("accept")} className="bg-success-600 text-white hover:bg-success-700"><Phone className="h-4 w-4" /><span>{t("accept")}</span></Button>}
        {incoming && <Button disabled={busy} variant="outline" onClick={() => void action("reject")}>{t("reject")}</Button>}
        {live && !incoming && <Button variant="destructive" disabled={busy} onClick={() => void action("end")}><PhoneOff className="h-4 w-4" />{t(call.status === "RINGING" ? "cancel" : "end")}</Button>}
        {joinable && <Button disabled={busy} variant="outline" onClick={() => { intent.current.add(call.id); void connect(call) }}>{t("join")}</Button>}
        {live && mediaState === "connected" && <Button variant="outline" disabled={busy} onClick={() => void toggleMic()}>
          {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{t(muted ? "unmute" : "mute")}</Button>}
        {live && mediaState === "connecting" && <span className="inline-flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" />{t("connecting")}</span>}
        {live && playbackBlocked && <Button variant="outline" onClick={() => void roomRef.current?.startAudio().catch(() => setError(t("audioBlocked")))}><Volume2 className="h-4 w-4" />{t("enableAudio")}</Button>}
      </div>
    </section>}
  </VoiceCallContext.Provider>
}
