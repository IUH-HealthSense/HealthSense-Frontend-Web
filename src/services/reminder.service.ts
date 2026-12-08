import axiosClient from "@/lib/axiosClient"
import type { ApiResponse } from "@/types/base"
import type { MeasurementReminder, ReminderInput, ReminderHistory, ReminderPushConfig, ReminderOccurrence } from "@/types/reminder"

const base = "/api/member/reminders"
async function get<T>(path: string) {
  return (await axiosClient.get<ApiResponse<T>, ApiResponse<T>>(base + path)).data
}
export const reminderApi = {
  list: () => get<MeasurementReminder[]>(""),
  due: () => get<ReminderOccurrence[]>("/due"),
  history: (page: number) => get<ReminderHistory>(`/history?page=${page}`),
  config: () => get<ReminderPushConfig>("/push-config"),
  async save(input: ReminderInput, id?: string) {
    if (id) return axiosClient.put(base + "/" + id, input)
    return axiosClient.post(base, input)
  },
  remove: (id: string) => axiosClient.delete(base + "/" + id),
  act: (id: string, action: "SEEN" | "SNOOZE", round: number) =>
    axiosClient.post(`${base}/history/${id}/actions`, { action, round }),
  async subscribe(endpoint: string, p256dh: string, auth: string) {
    return (await axiosClient.post<ApiResponse<string>, ApiResponse<string>>(
      base + "/subscriptions", { endpoint, p256dh, auth })).data
  },
  unsubscribe: (id: string) => axiosClient.delete(base + "/subscriptions/" + id),
}

