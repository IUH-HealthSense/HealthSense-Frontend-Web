import axiosClient from "@/lib/axiosClient"
import type { ApiResponse } from "@/types/base"
import type { VoiceCall } from "@/types/consultation-call"

const base = "/api/consultation-calls"
export const voiceCallApi = {
  current() { return axiosClient.get<ApiResponse<VoiceCall | null>, ApiResponse<VoiceCall | null>>(`${base}/current`) },
  start(sessionId: string | number, requestId: string) {
    return axiosClient.post<ApiResponse<VoiceCall>, ApiResponse<VoiceCall>>(`/api/consultation-sessions/${sessionId}/calls`, { requestId })
  },
  accept(id: string) { return axiosClient.post<ApiResponse<VoiceCall>, ApiResponse<VoiceCall>>(`${base}/${id}/accept`) },
  reject(id: string) { return axiosClient.post<ApiResponse<VoiceCall>, ApiResponse<VoiceCall>>(`${base}/${id}/reject`) },
  end(id: string) { return axiosClient.post<ApiResponse<VoiceCall>, ApiResponse<VoiceCall>>(`${base}/${id}/end`) },
  token(id: string, clientId: string) {
    return axiosClient.post<ApiResponse<{ url: string; token: string }>, ApiResponse<{ url: string; token: string }>>(
      `${base}/${id}/token`, { clientId }, { timeout: 20000 })
  },
  heartbeat(id: string, clientId: string) {
    return axiosClient.post<ApiResponse<VoiceCall>, ApiResponse<VoiceCall>>(`${base}/${id}/heartbeat`, { clientId })
  },
}
