import { useEffect } from "react"
import type { VoiceCall } from "@/types/consultation-call"

/** Browsers may block autoplay; the visible incoming-call panel always remains available. */
export function useCallRingtone(call: VoiceCall | null) {
  const id = call?.status === "RINGING" ? call.id : null
  const deadline = call?.ringingExpiresAt
  useEffect(() => {
    if (!id || !deadline || !window.AudioContext) return
    let context: AudioContext
    try { context = new AudioContext() } catch { return }
    let stopped = false
    const beep = () => {
      if (stopped || context.state !== "running") return
      const start = context.currentTime
      for (const frequency of [440, 480]) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.value = frequency
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.025, start + 0.03)
        gain.gain.setValueAtTime(0.025, start + 0.65)
        gain.gain.linearRampToValueAtTime(0, start + 0.7)
        oscillator.connect(gain).connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.75)
      }
    }
    void context.resume().then(beep).catch(() => undefined)
    const timer = window.setInterval(beep, 3000)
    const stop = () => { stopped = true; window.clearInterval(timer); void context.close().catch(() => undefined) }
    const expiry = window.setTimeout(stop, Math.max(0, Date.parse(deadline) - Date.now()))
    return () => {
      stopped = true
      window.clearInterval(timer)
      window.clearTimeout(expiry)
      if (context.state !== "closed") void context.close().catch(() => undefined)
    }
  }, [id, deadline])
}
