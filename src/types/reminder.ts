export interface ReminderInput {
  title: string
  time: string
  weekdays: number[]
  enabled: boolean
}
export interface MeasurementReminder extends ReminderInput { id: string; nextRunAt: string | null }
export interface ReminderOccurrence {
  id: string
  title: string
  scheduledAt: string
  status: "UNREAD" | "SEEN" | "SNOOZED" | "CANCELLED"
  round: number
  snoozeUntil: string | null
  seenAt: string | null
}
export interface ReminderHistory { items: ReminderOccurrence[]; hasMore: boolean }
export interface ReminderPushConfig { configured: boolean; publicKey: string }

