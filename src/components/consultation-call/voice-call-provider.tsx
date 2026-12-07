import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Client } from "@stomp/stompjs"
import SockJS from "sockjs-client"
import type { Room } from "livekit-client"
import axios from "axios"
import { useTranslation } from "react-i18next"
import { useToast } from "@/hooks/use-toast"
import { env } from "@/config"
import { useAuthStore } from "@/stores/auth-store"
import { parseJsonWithExactIntegers } from "@/lib/json"
import { voiceCallApi } from "@/services/consultation-call.service"
import { isLiveCall, mergeVoiceCall, type VoiceCall } from "@/types/consultation-call"
import { VoiceCallContext } from "./voice-call-context"
import { useCallRingtone } from "./use-call-ringtone"
import { createVoiceRoomSession, type VoiceRoomSession, type CallMediaState } from "./livekit-room-session"
import { VoiceCallPanel } from "./voice-call-panel"

export function VoiceCallProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation("voiceCall")
  const { toast } = useToast()
  const accessToken = useAuthStore((state) => state.accessToken)
  const user = useAuthStore((state) => state.userSession)
  const userId = user?.userId
  const enabled = Boolean(accessToken && userId && ["MEMBER", "DOCTOR"].includes(user?.role ?? ""))
  const [call, setCall] = useState<VoiceCall | null>(null)
  const [busy, setBusy] = useState(false)
  const [mediaState, setMediaState] = useState<CallMediaState>("idle")
  const [muted, setMuted] = useState(false)
  const [playbackBlocked, setPlaybackBlocked] = useState(false)
  const [error, setError] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const [clientId] = useState(() => crypto.randomUUID())
  const roomRef = useRef<Room | null>(null)
  const sessionRef = useRef<VoiceRoomSession | null>(null)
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
    const session = sessionRef.current
    sessionRef.current = null
    roomRef.current = null
    mediaCallId.current = null
    if (session) void session.dispose().catch(() => undefined)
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
      const [sdk, response] = await Promise.all([
        import("livekit-client"), voiceCallApi.token(target.id, clientId),
      ])
      if (version !== generation.current) return
      const session = createVoiceRoomSession(sdk, {
        audio: audioRef.current,
        isCurrent: (room) => roomRef.current === room,
        onState: setMediaState,
        onPlaybackBlocked: setPlaybackBlocked,
        onDisconnected: () => {
          sessionRef.current = null
          roomRef.current = null
          mediaCallId.current = null
          audioRef.current?.replaceChildren()
          setMediaState("disconnected")
        },
      })
      const room = session.room
      sessionRef.current = session
      roomRef.current = room
      mediaCallId.current = target.id
      await room.connect(response.data.url, response.data.token)
      if (version !== generation.current) { await session.dispose(); return }
      await room.localParticipant.setMicrophoneEnabled(true)
      if (version !== generation.current || roomRef.current !== room) { await session.dispose(); return }
      session.microphoneReady()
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
    if (!room || actionLock.current) return
    actionLock.current = true
    setBusy(true)
    try {
      await room.localParticipant.setMicrophoneEnabled(!room.localParticipant.isMicrophoneEnabled)
      if (roomRef.current === room) setMuted(!room.localParticipant.isMicrophoneEnabled)
    }
    catch (failure) { setError(describeError(failure)) }
    finally { actionLock.current = false; setBusy(false) }
  }
  const contextValue = useMemo(() => ({ call: enabled ? call : null, busy, start }), [enabled, call, busy, start])

  return <VoiceCallContext.Provider value={contextValue}>
    {children}
    <div ref={audioRef} className="hidden" aria-hidden="true" />
    {enabled && call && <VoiceCallPanel call={call} userId={userId} role={user?.role} now={now}
      mediaState={mediaState} muted={muted} playbackBlocked={playbackBlocked} busy={busy} error={error}
      onAction={(kind) => void action(kind)}
      onJoin={() => { intent.current.add(call.id); void connect(call) }}
      onToggleMic={() => void toggleMic()}
      onEnableAudio={() => void roomRef.current?.startAudio().catch(() => setError(t("audioBlocked")))}
      onDismiss={() => { dismissed.current.add(call.id); setCall(null) }} />}
  </VoiceCallContext.Provider>
}
