import { consultationApi } from "@/services/consultation.service"
import { env } from "@/config"
import type { ConsultationFinalSummaryResponse, UpsertConsultationFinalSummaryPayload } from "@/types/consultation"

/** All reads and writes share the same account/session validation. */
export function createSummaryDraftTransport(id: string, doctorId: string) {
  const requireOwner = (summary: ConsultationFinalSummaryResponse) => {
    if (String(summary.sessionId) !== id || String(summary.createdByDoctorId) !== doctorId) throw new Error("Unexpected summary owner")
    return summary
  }
  return {
    load: async (signal: AbortSignal) => {
      try {
        return requireOwner((await consultationApi.getDoctorFinalSummary(id, signal)).data)
      } catch (error) {
        if ((error as { response?: { status?: number } })?.response?.status === 404) return null
        throw error
      }
    },
    save: async (payload: UpsertConsultationFinalSummaryPayload, signal: AbortSignal) =>
      requireOwner((await consultationApi.updateDoctorFinalSummary(id, payload, signal)).data),
    finalize: async (version: number, signal: AbortSignal) =>
      requireOwner((await consultationApi.finalizeDoctorFinalSummary(id, version, signal)).data),
  }
}

/** Best effort on page exit; ordinary saves use axios and its token-refresh handling. */
export function saveSummaryOnExit(id: string, payload: UpsertConsultationFinalSummaryPayload, token: string) {
  const body = JSON.stringify(payload)
  // Browser keepalive has a shared ~64 KiB body quota; local backup covers larger drafts.
  if (new TextEncoder().encode(body).byteLength > 60000) return
  void fetch(`${env.API_BASE_URL}/api/doctor/consultation-sessions/${id}/final-summary`, {
    method: "PUT", body, keepalive: true, credentials: "include",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  }).catch(() => {})
}
