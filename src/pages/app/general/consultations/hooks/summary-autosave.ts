import type { ConsultationFinalSummaryResponse, UpsertConsultationFinalSummaryPayload } from "@/types/consultation"
import { draftIdentity, draftPayload, emptySummaryDraft, summaryToDraft, type SummaryDraftBackup, type SummaryDraftFields } from "./summary-draft.ts"

type Summary = ConsultationFinalSummaryResponse
export type SummarySavePhase = "loading" | "saved" | "dirty" | "saving" | "error" | "conflict" | "finalizing"
export interface SummaryAutosaveState {
  phase: SummarySavePhase
  ready: boolean
  draft: SummaryDraftFields
  summary: Summary | null
  savedAt: string | null
  error: unknown
  retryable: boolean
  recovered: boolean
  backupAvailable: boolean
  finalizing: boolean
  finalizationError?: boolean
}
export const initialSummaryState = (): SummaryAutosaveState => ({ phase: "loading", ready: false,
  draft: emptySummaryDraft(), summary: null, savedAt: null, error: null, retryable: false, recovered: false, backupAvailable: true, finalizing: false })
type Options = {
  backup: SummaryDraftBackup
  publish: (state: SummaryAutosaveState) => void
  load: (signal: AbortSignal) => Promise<Summary | null>
  save: (payload: UpsertConsultationFinalSummaryPayload, signal: AbortSignal) => Promise<Summary>
  finalize: (version: number, signal: AbortSignal) => Promise<Summary>
}
const versionOf = (summary: Summary | null): number => {
  if (!summary) return -1
  if (!Number.isSafeInteger(summary.version) || summary.version! < 0) throw new Error("Summary version unavailable; update core service")
  return summary.version!
}
function transient(error: unknown) {
  const status = (error as { response?: { status?: number } })?.response?.status
  return !status || status === 408 || status === 429 || status >= 500
}

/** Serial saves with compare-and-set versions; ambiguous writes are read back before retry. */
export function createSummaryAutosave(options: Options) {
  let state = initialSummaryState()
  let alive = true, editable = true, finalizing = false, resolving = false
  let baseVersion = -1
  let pending: Promise<boolean> | null = null
  let needsReconcile = false
  let lastAttempt: SummaryDraftFields | null = null
  const abort = new AbortController()
  const emit = (patch: Partial<SummaryAutosaveState>) => {
    state = { ...state, ...patch }
    if (alive) options.publish(state)
  }
  const dirty = () => draftIdentity(state.draft) !== draftIdentity(summaryToDraft(state.summary))
  const backup = () => emit({ backupAvailable: options.backup.write(state.draft, baseVersion) })
  const accept = (summary: Summary | null) => {
    baseVersion = versionOf(summary)
    emit({ summary, savedAt: summary?.updatedAt || null })
    options.backup.confirmed(summaryToDraft(summary))
    if (dirty()) backup()
  }
  const conflict = (summary: Summary | null) => {
    emit({ summary, phase: "conflict", error: null, retryable: false, finalizationError: false })
    backup()
  }
  const reconcile = async () => {
    const summary = await options.load(abort.signal)
    if (!alive) return false
    const version = versionOf(summary)
    if (lastAttempt && draftIdentity(summaryToDraft(summary)) === draftIdentity(lastAttempt)) {
      accept(summary)
    } else if (version !== baseVersion || summary?.status === "FINALIZED") {
      conflict(summary)
      return false
    }
    needsReconcile = false
    return true
  }
  const load = async () => {
    if (!alive || pending || finalizing || resolving) return
    resolving = true
    emit({ phase: "loading", error: null })
    const local = options.backup.read()
    try {
      const summary = await options.load(abort.signal)
      if (!alive) return
      baseVersion = versionOf(summary)
      const serverDraft = summaryToDraft(summary)
      const restore = local && draftIdentity(local.draft) !== draftIdentity(serverDraft)
      const hasConflict = restore && (local.baseVersion !== baseVersion || summary?.status === "FINALIZED")
      if (hasConflict) baseVersion = local.baseVersion
      emit({ ready: true, summary, savedAt: summary?.updatedAt || null,
        draft: restore ? local.draft : serverDraft, recovered: Boolean(restore), retryable: false,
        phase: restore ? (hasConflict ? "conflict" : "dirty") : "saved" })
      options.backup.confirmed(serverDraft)
      if (restore) backup()
    } catch (error) {
      if (alive) emit({ phase: "error", error, retryable: transient(error) })
    } finally {
      resolving = false
    }
  }
  const drain = async () => {
    if (!alive || !state.ready || resolving) return false
    try {
      if (state.finalizationError) {
        const summary = await options.load(abort.signal)
        if (!alive) return false
        if (summary?.status === "FINALIZED") {
          if (draftIdentity(state.draft) !== draftIdentity(summaryToDraft(summary))) { conflict(summary); return false }
          accept(summary)
        } else if (versionOf(summary) !== baseVersion) { conflict(summary); return false }
        emit({ finalizationError: false })
      }
      if (!editable || state.phase === "conflict" || state.summary?.status === "FINALIZED") {
        if (!dirty() && state.phase !== "conflict") emit({ phase: "saved", error: null })
        return !dirty()
      }
      if (needsReconcile && !await reconcile()) return false
      while (alive && editable && state.summary?.status !== "FINALIZED" && dirty()) {
        const sent = structuredClone(state.draft)
        lastAttempt = sent
        emit({ phase: "saving", error: null, retryable: false })
        try {
          const summary = await options.save(draftPayload(sent, baseVersion), abort.signal)
          if (!alive) return false
          accept(summary)
        } catch (error) {
          if (!alive) return false
          needsReconcile = true
          // Never repeat a possibly committed write before checking current backend state.
          try {
            if (!await reconcile()) return false
            if (!dirty()) { emit({ phase: "saved", error: null }); return true }
          } catch { /* Keep the local backup and reconcile again when the connection recovers. */ }
          emit({ phase: "error", error, retryable: transient(error) })
          return false
        }
      }
      if (alive) emit({ phase: dirty() ? "dirty" : "saved", error: null, retryable: false })
      return alive && !dirty()
    } catch (error) {
      if (alive) emit({ phase: "error", error, retryable: transient(error) })
      return false
    }
  }
  const save = (): Promise<boolean> => {
    if (!pending) pending = drain().finally(() => { pending = null })
    return pending
  }
  return {
    load, save,
    retry: () => finalizing ? undefined : state.ready ? save() : load(),
    setEditable(value: boolean) { editable = value },
    edit(draft: SummaryDraftFields) {
      if (!alive || !state.ready || !editable || finalizing || resolving || state.summary?.status === "FINALIZED") return
      emit({ draft: structuredClone(draft), phase: state.phase === "conflict" ? "conflict" : pending ? "saving" : "dirty", error: null })
      backup()
    },
    async useServer() {
      if (!alive || pending || finalizing || resolving) return
      resolving = true
      emit({ phase: "loading" })
      try {
        const summary = await options.load(abort.signal)
        if (!alive) return
        versionOf(summary)
        options.backup.discard()
        emit({ draft: summaryToDraft(summary), recovered: false })
        accept(summary)
        emit({ phase: "saved", error: null })
      } catch (error) {
        if (alive) emit({ phase: "conflict", error })
      } finally { resolving = false }
    },
    async keepLocal() {
      if (!alive || !editable || pending || finalizing || resolving || state.phase !== "conflict") return false
      resolving = true
      try {
        const summary = await options.load(abort.signal)
        if (!alive) return false
        if (summary?.status === "FINALIZED") { conflict(summary); return false }
        accept(summary)
        emit({ phase: "dirty" })
        resolving = false
        return await save()
      } catch (error) {
        if (alive) emit({ error })
        return false
      } finally { resolving = false }
    },
    async finalize() {
      if (!alive || finalizing || state.phase === "conflict" || !state.ready) return null
      finalizing = true
      emit({ phase: "finalizing", finalizing: true })
      try {
        if (!await save() || !alive || dirty()) return null
        if (state.summary?.status === "FINALIZED") return state.summary
        emit({ phase: "finalizing" })
        try {
          const summary = await options.finalize(baseVersion, abort.signal)
          if (!alive) return null
          if (draftIdentity(state.draft) !== draftIdentity(summaryToDraft(summary))) { conflict(summary); return null }
          accept(summary)
          emit({ draft: summaryToDraft(summary), phase: "saved" })
          return summary
        } catch (error) {
          if (!alive) return null
          try {
            const summary = await options.load(abort.signal)
            if (!alive) return null
            if (summary?.status === "FINALIZED") {
              if (draftIdentity(state.draft) !== draftIdentity(summaryToDraft(summary))) { conflict(summary); return null }
              accept(summary)
              emit({ draft: summaryToDraft(summary), phase: "saved" })
              return summary
            }
            if (versionOf(summary) !== baseVersion) { conflict(summary); return null }
          } catch { /* The last saved draft remains durable; never auto-finalize on retry. */ }
          emit({ phase: "error", error, retryable: true, finalizationError: true })
          return null
        }
      } finally {
        finalizing = false
        if (alive) emit({ finalizing: false })
      }
    },
    exitPayload() {
      return alive && state.ready && editable && !pending && !finalizing && state.phase !== "conflict"
        && state.summary?.status !== "FINALIZED" && dirty() ? draftPayload(state.draft, baseVersion) : null
    },
    dispose() { alive = false; abort.abort() },
  }
}
