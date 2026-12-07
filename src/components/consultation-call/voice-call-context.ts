import { createContext, useContext } from "react"
import type { VoiceCall } from "@/types/consultation-call"

export const VoiceCallContext = createContext<{
  call: VoiceCall | null
  busy: boolean
  start: (sessionId: string | number) => Promise<void>
} | null>(null)

export const useVoiceCall = () => useContext(VoiceCallContext)
