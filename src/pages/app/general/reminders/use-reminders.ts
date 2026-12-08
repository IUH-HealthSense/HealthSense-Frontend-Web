import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { reminderApi } from "@/services/reminder.service"
import { useAuthStore } from "@/stores/auth-store"
import type { MeasurementReminder, ReminderInput, ReminderOccurrence } from "@/types/reminder"

export function useReminders() {
  const userId = String(useAuthStore(state => state.userSession?.userId) ?? "")
  const client = useQueryClient()
  const key = ["measurement-reminders", userId]
  const [editor, setEditor] = useState<MeasurementReminder | "create" | null>(null)
  const [deleting, setDeleting] = useState<MeasurementReminder | null>(null)
  const [page, setPage] = useState(0)
  const schedules = useQuery({ queryKey: [...key, "schedules"], queryFn: reminderApi.list })
  const history = useQuery({ queryKey: [...key, "history", page], queryFn: () => reminderApi.history(page), refetchInterval: 15000 })
  const config = useQuery({ queryKey: [...key, "config"], queryFn: reminderApi.config })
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
  const act = (item: ReminderOccurrence, action: "SEEN" | "SNOOZE") => mutation.mutate(() => reminderApi.act(item.id, action, item.round))
  const openEditor = (value: MeasurementReminder | "create" | null) => { mutation.reset(); setEditor(value) }
  const openDelete = (value: MeasurementReminder | null) => { mutation.reset(); setDeleting(value) }
  return { userId, schedules, history, config, mutation, editor, openEditor, deleting, openDelete, page, setPage, save, toggle, remove, act }
}

