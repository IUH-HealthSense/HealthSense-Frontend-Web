import axiosClient from "@/lib/axiosClient"
import type { ApiResponse } from "@/types/base"
import type { MeasurementReminder, ReminderInput } from "@/types/reminder"

const base = "/api/member/reminders"
async function get<T>(path: string) {
  return (await axiosClient.get<ApiResponse<T>, ApiResponse<T>>(base + path)).data
}
export const reminderApi = {
  list: () => get<MeasurementReminder[]>(""),
  async save(input: ReminderInput, id?: string) {
    if (id) return axiosClient.put(base + "/" + id, input)
    return axiosClient.post(base, input)
  },
  remove: (id: string) => axiosClient.delete(base + "/" + id),
}

