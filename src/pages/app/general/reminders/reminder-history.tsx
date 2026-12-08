import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import type { ReminderOccurrence } from "@/types/reminder"

interface Props {
  items: ReminderOccurrence[]
  busy: boolean
  onAction: (item: ReminderOccurrence, action: "SEEN" | "SNOOZE") => void
}
function HistoryRow({ item, busy, onAction }: { item: ReminderOccurrence } & Omit<Props, "items">) {
  const { t, i18n } = useTranslation("reminders")
  const date = (value: string) => new Date(value).toLocaleString(i18n.language, { timeZone: "Asia/Ho_Chi_Minh" })
  return <li className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4 last:border-0">
    <div>
      <p className="font-medium">{item.title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{date(item.scheduledAt)} · {t(`status.${item.status}`)}</p>
      {item.status === "SNOOZED" && item.snoozeUntil && <p className="mt-1 text-xs text-primary-600">{t("snoozeUntil", { time: date(item.snoozeUntil) })}</p>}
    </div>
    {item.status === "UNREAD" && <div className="flex gap-2">
      <Button size="sm" variant="outline" disabled={busy} onClick={() => onAction(item, "SNOOZE")}>{t("snooze")}</Button>
      <Button size="sm" disabled={busy} onClick={() => onAction(item, "SEEN")}>{t("seen")}</Button>
    </div>}
  </li>
}
export function ReminderHistoryList({ items, ...props }: Props) {
  const { t } = useTranslation("reminders")
  if (!items.length) return <p className="py-6 text-sm text-muted-foreground">{t("historyEmpty")}</p>
  return <ul>{items.map(item => <HistoryRow key={item.id} item={item} {...props} />)}</ul>
}

