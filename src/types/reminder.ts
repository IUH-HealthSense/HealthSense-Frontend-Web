export interface ReminderInput {
  title: string
  time: string
  weekdays: number[]
  enabled: boolean
}
export interface MeasurementReminder extends ReminderInput { id: string; nextRunAt: string | null }

