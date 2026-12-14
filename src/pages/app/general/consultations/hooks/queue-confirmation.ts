import type { ConsultationRequestItem, ConsultationSessionItem, CurrentQueueStateResponse } from "@/types/consultation"

export type ConfirmationIntent = { requestId: string; offerId: string; memberId: string }
export type ConfirmationPhase = "idle" | "checking" | "submitting" | "unknown"
type Outcome = { kind: "confirmed"; session: ConsultationSessionItem }
  | { kind: "waiting" | "closed" | "unknown" }

function isOwnSession(session: ConsultationSessionItem, intent: ConfirmationIntent) {
  return Boolean(session.id) && String(session.requestId) === intent.requestId && String(session.memberId) === intent.memberId
}

/** A failed/empty GET is never evidence that the POST failed. */
export async function resolveQueueConfirmation(intent: ConfirmationIntent, signal: AbortSignal, api: {
  current: (signal: AbortSignal) => Promise<CurrentQueueStateResponse | null>
  requests: (page: number, signal: AbortSignal) => Promise<ConsultationRequestItem[]>
  session: (id: string | number, signal: AbortSignal) => Promise<ConsultationSessionItem>
}): Promise<Outcome> {
  try {
    const current = await api.current(signal)
    signal.throwIfAborted()
    if (current && String(current.requestId) === intent.requestId) {
      if (current.phase === "ACTIVE_SESSION") {
        if (!current.sessionId) return { kind: "unknown" }
        const session = await api.session(current.sessionId, signal)
        return isOwnSession(session, intent) ? { kind: "confirmed", session } : { kind: "unknown" }
      }
      if (current.phase === "WAITING_CONFIRMATION" && current.requestStatus === "QUEUED"
          && current.offerId === intent.offerId && current.doctorReady
          && Date.parse(current.memberConfirmExpiresAt ?? "") > Date.now()) return { kind: "waiting" }
      return { kind: "closed" }
    }
    // /current only exposes ACTIVE sessions. A successfully created session can
    // already be COMPLETED, or another request may now be current. Inspect the
    // original request, never substitute an unrelated active session.
    for (let page = 1; ; page++) {
      signal.throwIfAborted()
      const requests = await api.requests(page, signal)
      const request = requests.find(item => String(item.id) === intent.requestId)
      if (request) {
        if (String(request.memberId) !== intent.memberId) return { kind: "unknown" }
        if (request.status === "FULFILLED" && request.consultationSessionId) {
          const session = await api.session(request.consultationSessionId, signal)
          return isOwnSession(session, intent) ? { kind: "confirmed", session } : { kind: "unknown" }
        }
        return { kind: ["CANCELLED", "TIMED_OUT", "EXPIRED", "REJECTED"].includes(request.status) ? "closed" : "unknown" }
      }
      if (requests.length < 50) return { kind: "unknown" }
    }
  } catch {
    return { kind: "unknown" }
  }
}

function ambiguous(error: unknown) {
  const status = (error as { response?: { status?: number } })?.response?.status
  return !status || status === 408 || status >= 500
}

/** Owns the synchronous lock as well as the unresolved operation's identity. */
export function createQueueConfirmation(deps: {
  resolve: (intent: ConfirmationIntent, signal: AbortSignal) => Promise<Outcome>
  submit: (intent: ConfirmationIntent, signal: AbortSignal) => Promise<ConsultationSessionItem>
  changed: (phase: ConfirmationPhase) => void
  confirmed: (session: ConsultationSessionItem) => void
  rejected: (error: unknown) => void
  waiting: () => void
  closed: () => void
}) {
  const abort = new AbortController()
  let alive = true
  let running = false
  let pending: ConfirmationIntent | null = null
  const publish = (phase: ConfirmationPhase) => { if (alive) deps.changed(phase) }
  const finish = () => { pending = null; publish("idle") }
  const apply = (outcome: Outcome) => {
    if (!alive) return
    if (outcome.kind === "unknown") { publish("unknown"); return }
    finish()
    if (outcome.kind === "confirmed") deps.confirmed(outcome.session)
    else if (outcome.kind === "waiting") deps.waiting()
    else deps.closed()
  }
  const execute = async (intent: ConfirmationIntent, submit: boolean) => {
    if (!alive || running) return
    running = true
    pending = intent
    publish("checking")
    try {
      const outcome = await deps.resolve(intent, abort.signal)
      if (!alive) return
      if (outcome.kind !== "waiting" || !submit) { apply(outcome); return }
      publish("submitting")
      let session: ConsultationSessionItem
      try {
        session = await deps.submit(intent, abort.signal)
      } catch (error) {
        if (!alive) return
        if (!ambiguous(error)) { finish(); deps.rejected(error); return }
        publish("checking")
        apply(await deps.resolve(intent, abort.signal))
        return
      }
      if (!alive) return
      apply(isOwnSession(session, intent) ? { kind: "confirmed", session } : { kind: "unknown" })
    } catch {
      if (pending) publish("unknown")
    } finally {
      running = false
    }
  }
  // Publish the controller's initial lifecycle state just like later changes.
  publish("idle")
  return {
    confirm: (intent: ConfirmationIntent) => pending ? Promise.resolve() : execute(intent, true),
    check: () => pending ? execute(pending, false) : Promise.resolve(),
    blocked: () => pending !== null || running,
    dispose: () => { alive = false; abort.abort() },
  }
}
