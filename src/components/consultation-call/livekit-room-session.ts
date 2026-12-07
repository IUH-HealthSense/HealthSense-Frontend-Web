import type { Room, RemoteTrack, ConnectionState } from "livekit-client"

export type CallMediaState = "idle" | "connecting" | "connected" | "reconnecting" | "disconnected"

interface RoomCallbacks {
  audio: HTMLDivElement | null
  isCurrent: (room: Room) => boolean
  onState: (state: CallMediaState) => void
  onPlaybackBlocked: (blocked: boolean) => void
  onDisconnected: () => void
}

/** Own every application listener together with its room, including failed/stale connections. */
export function createVoiceRoomSession(sdk: typeof import("livekit-client"), callbacks: RoomCallbacks) {
  const { Room, RoomEvent, Track } = sdk
  const room = new Room({ audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
  let microphoneReady = false
  let disposed = false
  const onTrack = (track: RemoteTrack) => {
    if (track.kind === Track.Kind.Audio && callbacks.isCurrent(room)) callbacks.audio?.appendChild(track.attach())
  }
  const onUntrack = (track: RemoteTrack) => { track.detach().forEach((element) => element.remove()) }
  const onPlayback = () => {
    if (callbacks.isCurrent(room)) callbacks.onPlaybackBlocked(!room.canPlaybackAudio)
  }
  const onState = (state: ConnectionState) => {
    if (!callbacks.isCurrent(room)) return
    if (state === sdk.ConnectionState.Reconnecting || state === sdk.ConnectionState.SignalReconnecting) callbacks.onState("reconnecting")
    if (state === sdk.ConnectionState.Connected && microphoneReady) callbacks.onState("connected")
  }
  const onDisconnected = () => {
    if (callbacks.isCurrent(room)) callbacks.onDisconnected()
    void dispose().catch(() => undefined)
  }
  const dispose = async () => {
    if (disposed) return
    disposed = true
    room.off(RoomEvent.TrackSubscribed, onTrack)
    room.off(RoomEvent.TrackUnsubscribed, onUntrack)
    room.off(RoomEvent.AudioPlaybackStatusChanged, onPlayback)
    room.off(RoomEvent.ConnectionStateChanged, onState)
    room.off(RoomEvent.Disconnected, onDisconnected)
    await room.disconnect()
  }
  room.on(RoomEvent.TrackSubscribed, onTrack)
  room.on(RoomEvent.TrackUnsubscribed, onUntrack)
  room.on(RoomEvent.AudioPlaybackStatusChanged, onPlayback)
  room.on(RoomEvent.ConnectionStateChanged, onState)
  room.on(RoomEvent.Disconnected, onDisconnected)
  return { room, dispose, microphoneReady: () => { microphoneReady = true } }
}

export type VoiceRoomSession = ReturnType<typeof createVoiceRoomSession>
