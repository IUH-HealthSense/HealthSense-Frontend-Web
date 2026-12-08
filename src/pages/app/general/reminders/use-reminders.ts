import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { reminderApi } from "@/services/reminder.service"
import { useAuthStore } from "@/stores/auth-store"
import type { MeasurementReminder, ReminderInput } from "@/types/reminder"

export function useReminders() {
  const userId = String(useAuthStore(state => state.userSession?.userId) ?? "")
  const client = useQueryClient()
  const key = ["measurement-reminders", userId]
  const [editor, setEditor] = useState<MeasurementReminder | "create" | null>(null)
  const [deleting, setDeleting] = useState<MeasurementReminder | null>(null)
  const schedules = useQuery({ queryKey: [...key, "schedules"], queryFn: reminderApi.list })
  const mutation = useMutation({
    mutationFn: (operation: () => Promise<unknown>) => operation(),
    onSuccess: async () => {
      setEditor(null); setDeleting(null)
      await client.invalidateQueries({ queryKey: key })
    },
  })
  const save = (input: ReminderInput) => mutation.mutate(() => reminderApi.save(input, typeof editor === "object" ? editor?.id : undefined))
  const toggle = (reminder: MeasurementReminder) => mutation.mutate(() => reminderApi.save({ ...reminder, enabled: !reminder.enabled }, reminder.id))
  const remove = () => { if (deleting) mutation.mutate(() => reminderApi.remove(deleting.id)) }
  const openEditor = (value: MeasurementReminder | "create" | null) => { mutation.reset(); setEditor(value) }
  const openDelete = (value: MeasurementReminder | null) => { mutation.reset(); setDeleting(value) }
  return { userId, schedules, mutation, editor, openEditor, deleting, openDelete, save, toggle, remove }
}

