import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react"
import { consultationApi } from "@/services/consultation.service"
import { createQueueConfirmation, resolveQueueConfirmation, type ConfirmationPhase } from "./queue-confirmation"

type Callbacks = Pick<Parameters<typeof createQueueConfirmation>[0], "confirmed" | "rejected" | "waiting" | "closed">

export function useQueueConfirmation(memberId: string | number | undefined, callbacks: Callbacks) {
  const owner = memberId == null ? null : String(memberId)
  const controller = useRef<ReturnType<typeof createQueueConfirmation> | null>(null)
  const [state, setState] = useState<{ owner: string | null; phase: ConfirmationPhase }>({ owner: null, phase: "idle" })
  const confirmed = useEffectEvent(callbacks.confirmed)
  const rejected = useEffectEvent(callbacks.rejected)
  const waiting = useEffectEvent(callbacks.waiting)
  const closed = useEffectEvent(callbacks.closed)
  useEffect(() => {
    if (!owner) return
    const current = createQueueConfirmation({
      resolve: (intent, signal) => resolveQueueConfirmation(intent, signal, {
        current: async signal => {
          try { return (await consultationApi.getCurrentQueueState(signal)).data }
          catch (error) {
            if ((error as { response?: { status?: number } })?.response?.status === 404) return null
            throw error
          }
        },
        requests: async (page, signal) => (await consultationApi.listMyRequests({ page, size: 50 }, signal)).data.content,
        session: async (id, signal) => (await consultationApi.getSession(id, signal)).data,
      }),
      submit: async (intent, signal) => (await consultationApi.confirmQueueRequest(intent.requestId, { offerId: intent.offerId }, signal)).data,
      changed: phase => setState({ owner, phase }),
      confirmed, rejected, waiting, closed,
    })
    controller.current = current
    return () => {
      current.dispose()
      if (controller.current === current) controller.current = null
    }
  }, [owner])
  const phase = state.owner === owner ? state.phase : "idle"
  const check = useCallback(() => controller.current?.check(), [])
  useEffect(() => {
    if (phase !== "unknown") return
    const retry = () => { if (navigator.onLine !== false) void check() }
    const timer = setInterval(retry, 5000)
    window.addEventListener("online", retry)
    return () => { clearInterval(timer); window.removeEventListener("online", retry) }
  }, [phase, check])
  return {
    phase,
    check,
    blocked: useCallback(() => controller.current?.blocked() ?? false, []),
    confirm: useCallback((requestId: string | number, offerId: string) => {
      if (!owner) return
      return controller.current?.confirm({ requestId: String(requestId), offerId, memberId: owner })
    }, [owner]),
  }
}
