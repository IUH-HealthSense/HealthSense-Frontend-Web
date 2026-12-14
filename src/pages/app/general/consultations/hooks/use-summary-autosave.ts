import { useCallback, useEffect, useRef, useState } from "react"
import { useAuthStore } from "@/stores/auth-store"
import { createSummaryAutosave, initialSummaryState, type SummaryAutosaveState } from "./summary-autosave"
import { createSummaryDraftBackup, type SummaryDraftBackup, type SummaryDraftFields } from "./summary-draft"
import { createSummaryDraftTransport, saveSummaryOnExit } from "./summary-draft-transport"

const unavailableBackup: SummaryDraftBackup = { read: () => null, write: () => false, confirmed: () => {}, discard: () => {} }

type Controller = ReturnType<typeof createSummaryAutosave>

export function useSummaryAutosave(sessionId: string | number, editable: boolean) {
  const doctorId = useAuthStore(state => state.userSession?.userId)
  const id = String(sessionId)
  const scope = doctorId == null ? "" : `${doctorId}:${id}`
  const [snapshot, setSnapshot] = useState<{ scope: string; state: SummaryAutosaveState }>(() => ({ scope: "", state: initialSummaryState() }))
  const active = useRef<{ scope: string; controller: Controller } | null>(null)

  useEffect(() => {
    if (!scope) return
    let backup = unavailableBackup
    try { backup = createSummaryDraftBackup(window.localStorage, String(doctorId), id) } catch { /* Storage disabled. */ }
    const controller = createSummaryAutosave({
      ...createSummaryDraftTransport(id, String(doctorId)), backup,
      publish: state => setSnapshot({ scope, state }),
    })
    const current = { scope, controller }
    active.current = current
    void controller.load()
    const flush = () => { void controller.retry() }
    const onHidden = () => { if (document.visibilityState === "hidden") flush() }
    const onExit = () => {
      const auth = useAuthStore.getState()
      const payload = controller.exitPayload()
      if (!payload || !auth.accessToken || String(auth.userSession?.userId) !== String(doctorId)) return
      saveSummaryOnExit(id, payload, auth.accessToken)
    }
    // Bound the debounce during continuous typing; clean drafts never issue a PUT.
    const checkpoint = setInterval(() => {
      if (document.visibilityState !== "hidden" && navigator.onLine !== false) flush()
    }, 10000)
    window.addEventListener("online", flush)
    document.addEventListener("visibilitychange", onHidden)
    window.addEventListener("pagehide", onExit)
    return () => {
      clearInterval(checkpoint)
      window.removeEventListener("online", flush)
      document.removeEventListener("visibilitychange", onHidden)
      window.removeEventListener("pagehide", onExit)
      controller.dispose()
      if (active.current === current) active.current = null
    }
  }, [scope, id, doctorId])

  useEffect(() => {
    if (active.current?.scope === scope) active.current.controller.setEditable(editable)
  }, [scope, editable])
  const current = snapshot.scope === scope
  const state = current ? snapshot.state : initialSummaryState()
  useEffect(() => {
    if (!current || !editable || state.finalizing) return
    const delay = state.phase === "dirty" ? 1000 : state.phase === "error" && state.retryable ? 5000 : null
    if (delay == null) return
    const timer = setTimeout(() => {
      const controller = active.current?.scope === scope ? active.current.controller : null
      if (!state.ready) void controller?.load()
      else void controller?.save()
    }, delay)
    return () => clearTimeout(timer)
  }, [current, scope, editable, state.phase, state.draft, state.retryable, state.ready, state.finalizing])

  const edit = useCallback((draft: SummaryDraftFields) => {
    if (active.current?.scope === scope) active.current.controller.edit(draft)
  }, [scope])
  const save = useCallback(async () => active.current?.scope === scope ? active.current.controller.save() : false, [scope])
  const reload = useCallback(() => { if (active.current?.scope === scope) void active.current.controller.load() }, [scope])
  const useServer = useCallback(() => { if (active.current?.scope === scope) void active.current.controller.useServer() }, [scope])
  const keepLocal = useCallback(() => { if (active.current?.scope === scope) void active.current.controller.keepLocal() }, [scope])
  const finalize = useCallback(async () => active.current?.scope === scope ? active.current.controller.finalize() : null, [scope])
  return { ...state, edit, save, reload, useServer, keepLocal, finalize }
}
