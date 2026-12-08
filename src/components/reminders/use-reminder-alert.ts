import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { reminderApi } from "@/services/reminder.service"
import { ReminderChime } from "@/lib/reminder-chime"
import type { ReminderOccurrence } from "@/types/reminder"

const receiptKey = (userId: string) => "healthsense.reminder-alerts." + userId
function claim(userId: string, item: ReminderOccurrence) {
  const key = item.id + ":" + item.round
  try {
    const raw = localStorage.getItem(receiptKey(userId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    const seen = Array.isArray(parsed) ? parsed.filter(value => typeof value === "string") : []
    if (seen.includes(key)) return false
    localStorage.setItem(receiptKey(userId), JSON.stringify([...seen.slice(-99), key]))
  } catch { /* Notifications still work with storage disabled. */ }
  return true
}
function useReminderAudio(activeKey: string | null) {
  const chime = useRef<ReminderChime | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const sound = new ReminderChime()
    chime.current = sound
    const unlock = () => { void sound.unlock().then(setReady) }
    const test = () => { void sound.unlock().then(value => { setReady(value); if (value) sound.play() }) }
    document.addEventListener("pointerdown", unlock)
    document.addEventListener("keydown", unlock)
    window.addEventListener("healthsense-reminder-test-sound", test)
    return () => {
      document.removeEventListener("pointerdown", unlock)
      document.removeEventListener("keydown", unlock)
      window.removeEventListener("healthsense-reminder-test-sound", test)
      chime.current = null
      sound.dispose()
    }
  }, [])
  useEffect(() => {
    if (!activeKey) return
    const sound = chime.current
    sound?.play()
    let rings = 1
    const timer = window.setInterval(() => { if (++rings <= 4) sound?.play() }, 3000)
    const end = window.setTimeout(() => window.clearInterval(timer), 12000)
    return () => { window.clearInterval(timer); window.clearTimeout(end) }
  }, [activeKey])
  return ready
}
export function useReminderAlert(userId: string) {
  const client = useQueryClient()
  const [active, setActive] = useState<ReminderOccurrence | null>(null)
  const query = useQuery({ queryKey: ["measurement-reminder-alerts", userId], queryFn: reminderApi.due,
    refetchInterval: 5000, refetchIntervalInBackground: true })
  const ready = useReminderAudio(active ? active.id + ":" + active.round : null)
  useEffect(() => {
    const items = query.data
    if (!items) return
    if (active) {
      if (!items.some(item => item.id === active.id && item.round === active.round)) setActive(null)
      return
    }
    let disposed = false
    const show = () => {
      if (disposed) return
      const next = items.find(item => claim(userId, item))
      if (next) setActive(next)
    }
    // Web Locks serializes claims across open tabs; receipts also prevent replay after reload.
    if (navigator.locks) void navigator.locks.request("healthsense-reminders-" + userId, show).catch(() => {})
    else show()
    return () => { disposed = true }
  }, [query.data, active, userId])
  const mutation = useMutation({
    mutationFn: ({ item, action }: { item: ReminderOccurrence; action: "SEEN" | "SNOOZE" }) =>
      reminderApi.act(item.id, action, item.round),
    onSuccess: async () => {
      setActive(null)
      await Promise.all([
        client.invalidateQueries({ queryKey: ["measurement-reminder-alerts", userId] }),
        client.invalidateQueries({ queryKey: ["measurement-reminders", userId] }),
      ])
    },
  })
  const act = (action: "SEEN" | "SNOOZE") => { if (active) mutation.mutate({ item: active, action }) }
  const dismiss = () => { mutation.reset(); setActive(null) }
  return { active, ready, busy: mutation.isPending, failed: mutation.isError, act, dismiss }
}

