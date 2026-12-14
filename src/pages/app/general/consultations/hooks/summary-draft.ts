import type { ConsultationFinalSummaryResponse, UpsertConsultationFinalSummaryPayload } from "@/types/consultation"

export interface SummaryDraftFields {
  summaryText: string
  observations: string
  recommendations: string
  followUpRecommendation: string
  referencedHealthRecordIds: (string | number)[]
}
export const emptySummaryDraft = (): SummaryDraftFields => ({
  summaryText: "", observations: "", recommendations: "", followUpRecommendation: "", referencedHealthRecordIds: [],
})
export function summaryToDraft(summary: ConsultationFinalSummaryResponse | null): SummaryDraftFields {
  return {
    summaryText: summary?.summary || "", observations: summary?.observations || "",
    recommendations: summary?.recommendations || "", followUpRecommendation: summary?.followUpRecommendation || "",
    referencedHealthRecordIds: [...(summary?.referencedHealthRecordIds || [])],
  }
}
export function draftPayload(draft: SummaryDraftFields, expectedVersion: number): UpsertConsultationFinalSummaryPayload {
  return { summary: draft.summaryText, observations: draft.observations, recommendations: draft.recommendations,
    followUpRecommendation: draft.followUpRecommendation, referencedHealthRecordIds: [...draft.referencedHealthRecordIds], expectedVersion }
}
export function draftIdentity(draft: SummaryDraftFields) {
  return JSON.stringify([draft.summaryText, draft.observations, draft.recommendations,
    draft.followUpRecommendation.trim() ? draft.followUpRecommendation : "",
    [...new Set(draft.referencedHealthRecordIds.map(String))].sort()])
}

export type DraftBackup = { draft: SummaryDraftFields; baseVersion: number; editedAt: number }
export interface SummaryDraftBackup {
  read: () => DraftBackup | null
  write: (draft: SummaryDraftFields, baseVersion: number) => boolean
  confirmed: (draft: SummaryDraftFields) => void
  discard: () => void
}

/** Separate account/session/writer keys preserve concurrent tabs; only unsaved edits are retained. */
export function createSummaryDraftBackup(storage: Storage, doctorId: string, sessionId: string): SummaryDraftBackup {
  const prefix = `healthsense.summary-draft.v1:${encodeURIComponent(doctorId)}:${encodeURIComponent(sessionId)}:`
  const key = `${prefix}${Date.now()}-${Math.random().toString(36).slice(2)}`
  let recovered: { key: string; raw: string } | null = null
  function entries() {
    const result: { key: string; raw: string; data: DraftBackup }[] = []
    for (let index = 0; index < storage.length; index++) {
      const itemKey = storage.key(index)
      if (!itemKey?.startsWith(prefix)) continue
      const raw = storage.getItem(itemKey)
      if (!raw) continue
      try {
        const data = JSON.parse(raw) as DraftBackup
        const fields = data.draft
        if (!Number.isSafeInteger(data.baseVersion) || data.baseVersion < -1
          || !Number.isFinite(data.editedAt)
          || !fields || ![fields.summaryText, fields.observations, fields.recommendations, fields.followUpRecommendation]
            .every(value => typeof value === "string" && value.length <= 10000)
          || !Array.isArray(fields.referencedHealthRecordIds)
          || !fields.referencedHealthRecordIds.every(id => typeof id === "string" || typeof id === "number")) continue
        result.push({ key: itemKey, raw, data })
      } catch { /* Ignore an incomplete or obsolete backup. */ }
    }
    return result
  }
  return {
    read() {
      try {
        const latest = entries().sort((a, b) => b.data.editedAt - a.data.editedAt)[0]
        recovered = latest ? { key: latest.key, raw: latest.raw } : null
        return latest?.data || null
      } catch { return null }
    },
    write(draft, baseVersion) {
      try { storage.setItem(key, JSON.stringify({ draft, baseVersion, editedAt: Date.now() })); return true }
      catch { return false }
    },
    confirmed(draft) {
      try {
        for (const entry of entries()) {
          if (draftIdentity(entry.data.draft) === draftIdentity(draft)
            && storage.getItem(entry.key) === entry.raw) storage.removeItem(entry.key)
        }
      } catch { /* A confirmed server draft is already durable. */ }
    },
    discard() {
      try {
        storage.removeItem(key)
        if (recovered && storage.getItem(recovered.key) === recovered.raw) storage.removeItem(recovered.key)
      } catch { /* Browser storage may be unavailable. */ }
    },
  }
}
