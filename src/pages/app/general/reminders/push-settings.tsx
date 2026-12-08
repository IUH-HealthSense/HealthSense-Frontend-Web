import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { BellRing, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { supportsReminderPush } from "@/lib/reminder-browser"
import { enableReminderPush, disableReminderPush, reminderPushEnabled } from "@/lib/reminder-push"
import type { ReminderPushConfig } from "@/types/reminder"

export function PushSettings({ config, userId }: { config?: ReminderPushConfig; userId: string }) {
  const { t } = useTranslation("reminders")
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const supported = supportsReminderPush()
  useEffect(() => {
    let disposed = false
    if (supported) void reminderPushEnabled(userId).then(value => { if (!disposed) setEnabled(value) }).catch(() => {})
    return () => { disposed = true }
  }, [userId, supported])

  async function toggle() {
    setBusy(true); setError("")
    try {
      if (enabled) { await disableReminderPush(); setEnabled(false) }
      else {
        const granted = await enableReminderPush(userId, config!.publicKey)
        setEnabled(granted)
        if (!granted) setError(t("permissionDenied"))
      }
    } catch { setError(t("pushError")) }
    finally { setBusy(false) }
  }
  const unavailable = !supported ? t("unsupported") : t("notConfigured")
  return <section className="rounded-2xl border border-primary-100 bg-primary-50/50 p-5">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
        <div><h2 className="font-semibold">{t("pushTitle")}</h2>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">{t("pushDescription")}</p>
          {(!supported || config?.configured === false) && <p className="mt-2 text-sm text-warning-700">{unavailable}</p>}
        </div>
      </div>
      <Button variant={enabled ? "outline" : "default"} disabled={busy || !supported || (!enabled && !config?.configured)}
        onClick={() => void toggle()}>{enabled ? t("disablePush") : t("enablePush")}</Button>
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-primary-100 pt-4">
      <p className="max-w-xl text-sm text-muted-foreground">{t("soundDescription")}</p>
      <Button variant="outline" onClick={() => window.dispatchEvent(new Event("healthsense-reminder-test-sound"))}>
        <Volume2 className="h-4 w-4" />{t("testSound")}
      </Button>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-danger-600">{error}</p>}
  </section>
}

