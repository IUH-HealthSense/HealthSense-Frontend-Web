import { useState, type FormEvent } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { MeasurementReminder, ReminderInput } from "@/types/reminder"

interface Props {
  initial?: MeasurementReminder
  busy: boolean
  onSave: (input: ReminderInput) => void
  onCancel: () => void
}
export function ReminderForm({ initial, busy, onSave, onCancel }: Props) {
  const { t } = useTranslation("reminders")
  const [form, setForm] = useState<ReminderInput>(() => initial ?? {
    title: "", time: "08:00",
    weekdays: [1, 2, 3, 4, 5, 6, 7], enabled: true,
  })
  function submit(event: FormEvent) { event.preventDefault(); onSave(form) }
  function toggleDay(day: number) {
    setForm(previous => ({ ...previous, weekdays: previous.weekdays.includes(day)
      ? previous.weekdays.filter(value => value !== day) : [...previous.weekdays, day].sort() }))
  }
  return <form onSubmit={submit} className="space-y-5">
    <label className="block space-y-2 text-sm font-medium">
      <span>{t("name")}</span>
      <Input required maxLength={100} value={form.title} placeholder={t("namePlaceholder")}
        onChange={event => setForm(previous => ({ ...previous, title: event.target.value }))} />
    </label>
      <label className="block space-y-2 text-sm font-medium">
        <span>{t("time")}</span>
        <Input required type="time" step={60} value={form.time}
          onChange={event => setForm(previous => ({ ...previous, time: event.target.value }))} />
      </label>
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{t("repeat")}</legend>
      <div className="flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5, 6, 7].map(day => <Button key={day} type="button" size="sm"
          variant={form.weekdays.includes(day) ? "default" : "outline"} aria-pressed={form.weekdays.includes(day)}
          onClick={() => toggleDay(day)}>{t(`days.${day}`)}</Button>)}
      </div>
    </fieldset>
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={form.enabled}
        onChange={event => setForm(previous => ({ ...previous, enabled: event.target.checked }))} />
      {t("enabled")}
    </label>
    <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>{t("cancel")}</Button>
      <Button type="submit" disabled={busy || !form.title.trim() || !form.weekdays.length}>{busy ? t("saving") : t("save")}</Button>
    </div>
  </form>
}

