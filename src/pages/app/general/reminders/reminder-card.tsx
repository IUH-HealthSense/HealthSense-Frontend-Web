import { BellRing, Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import type { MeasurementReminder } from "@/types/reminder"

interface Props {
  reminder: MeasurementReminder
  busy: boolean
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
}
export function ReminderCard({ reminder, busy, onEdit, onToggle, onDelete }: Props) {
  const { t, i18n } = useTranslation("reminders")
  const next = reminder.nextRunAt ? new Date(reminder.nextRunAt).toLocaleString(i18n.language, { timeZone: "Asia/Ho_Chi_Minh" }) : t("paused")
  return <article className="rounded-2xl border border-border bg-card p-5 shadow-xs">
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="rounded-xl bg-primary-50 p-2.5 text-primary-600"><BellRing className="h-5 w-5" /></span>
        <h2 className="break-words font-semibold">{reminder.title}</h2>
      </div>
      <Button variant="outline" size="sm" disabled={busy} onClick={onToggle}
        aria-pressed={reminder.enabled}>{reminder.enabled ? t("pause") : t("resume")}</Button>
    </div>
    <p className="mt-5 text-3xl font-semibold tracking-tight">{reminder.time.slice(0, 5)}</p>
    <p className="mt-2 text-sm text-muted-foreground">{[...reminder.weekdays].sort().map(day => t(`days.${day}`)).join(" · ")}</p>
    <p className="mt-4 border-t border-border pt-3 text-sm">{t("next", { time: next })}</p>
    <div className="mt-3 flex justify-end gap-2">
      <Button variant="ghost" size="sm" disabled={busy} onClick={onEdit}><Pencil className="h-4 w-4" />{t("edit")}</Button>
      <Button variant="ghost" size="sm" disabled={busy} className="text-danger-600" onClick={onDelete}><Trash2 className="h-4 w-4" />{t("delete")}</Button>
    </div>
  </article>
}

