import { BellRing, Volume2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { USER_ROLES } from "@/constants"
import { useAuthStore } from "@/stores/auth-store"
import { useReminderAlert } from "./use-reminder-alert"

function MemberReminderAlert({ userId }: { userId: string }) {
  const { t } = useTranslation("reminders")
  const alert = useReminderAlert(userId)
  return <Dialog open={Boolean(alert.active)} onOpenChange={open => { if (!open && !alert.busy) alert.dismiss() }}>
    <DialogContent className="overflow-hidden border-2 border-primary-300 p-0 sm:max-w-lg">
      <div className="bg-primary-600 px-6 py-7 text-white">
        <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20">
          <BellRing className="h-9 w-9 motion-safe:animate-pulse" />
        </span>
        <DialogHeader>
          <DialogTitle className="text-2xl text-white">{t("alertTitle")}</DialogTitle>
          <DialogDescription className="text-base text-white/90">{alert.active?.title}</DialogDescription>
        </DialogHeader>
      </div>
      <div className="space-y-4 px-6 pb-6">
        <p className="pt-4 text-sm text-muted-foreground">{t("alertDescription")}</p>
        {!alert.ready && <p className="text-sm text-warning-700">{t("soundBlocked")}</p>}
        {alert.failed && <p role="alert" className="text-sm text-danger-600">{t("saveError")}</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" disabled={alert.busy} onClick={() => alert.act("SNOOZE")}>{t("snooze")}</Button>
          <Button disabled={alert.busy} onClick={() => alert.act("SEEN")}>{t("seen")}</Button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button size="sm" variant="ghost" onClick={() => window.dispatchEvent(new Event("healthsense-reminder-test-sound"))}>
            <Volume2 className="h-4 w-4" />{t("testSound")}
          </Button>
          <Button size="sm" variant="ghost" disabled={alert.busy} onClick={alert.dismiss}>{t("dismiss")}</Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
}
export function ReminderAlert() {
  const session = useAuthStore(state => state.userSession)
  if (session?.role !== USER_ROLES.MEMBER) return null
  return <MemberReminderAlert key={String(session.userId)} userId={String(session.userId)} />
}

