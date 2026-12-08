import { Plus, BellRing } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { ReminderForm } from "./reminder-form"
import { ReminderCard } from "./reminder-card"
import { useReminders } from "./use-reminders"

function ReminderDialogs({ state }: { state: ReturnType<typeof useReminders> }) {
  const { t } = useTranslation("reminders")
  return <>
    <Dialog open={state.editor !== null} onOpenChange={open => { if (!open && !state.mutation.isPending) state.openEditor(null) }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{state.editor === "create" ? t("create") : t("edit")}</DialogTitle>
          <DialogDescription>{t("formDescription")}</DialogDescription></DialogHeader>
        {state.mutation.isError && <p role="alert" className="text-sm text-danger-600">{t("saveError")}</p>}
        {state.editor !== null && <ReminderForm key={typeof state.editor === "string" ? "create" : state.editor.id}
          initial={typeof state.editor === "object" ? state.editor : undefined} busy={state.mutation.isPending}
          onSave={state.save} onCancel={() => state.openEditor(null)} />}
      </DialogContent>
    </Dialog>
    <Dialog open={state.deleting !== null} onOpenChange={open => { if (!open && !state.mutation.isPending) state.openDelete(null) }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("deleteTitle")}</DialogTitle>
          <DialogDescription>{t("deleteDescription", { title: state.deleting?.title })}</DialogDescription></DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={state.mutation.isPending} onClick={() => state.openDelete(null)}>{t("cancel")}</Button>
          <Button variant="destructive" disabled={state.mutation.isPending} onClick={state.remove}>{t("delete")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>
}
function ScheduleList({ state }: { state: ReturnType<typeof useReminders> }) {
  const { t } = useTranslation("reminders")
  if (state.schedules.isPending) return <p role="status">{t("loading")}</p>
  if (state.schedules.isError) return <Button variant="outline" onClick={() => void state.schedules.refetch()}>{t("retry")}</Button>
  if (!state.schedules.data.length) return <div className="rounded-2xl border border-dashed border-border p-10 text-center">
    <BellRing className="mx-auto mb-3 h-10 w-10 text-primary-400" /><h2 className="font-semibold">{t("emptyTitle")}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t("emptyDescription")}</p>
    <Button className="mt-4" onClick={() => state.openEditor("create")}><Plus className="h-4 w-4" />{t("create")}</Button>
  </div>
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    {state.schedules.data.map(reminder => <ReminderCard key={reminder.id} reminder={reminder} busy={state.mutation.isPending}
      onEdit={() => state.openEditor(reminder)} onToggle={() => state.toggle(reminder)} onDelete={() => state.openDelete(reminder)} />)}
  </div>
}
export default function RemindersPage() {
  const { t } = useTranslation("reminders")
  const state = useReminders()
  return <Page>
    <PageHeader title={t("title")} description={t("description")}
      actions={<Button onClick={() => state.openEditor("create")}><Plus className="h-4 w-4" />{t("create")}</Button>} />
    <PageBody className="space-y-6">
      {state.mutation.isError && <p role="alert" className="text-sm text-danger-600">{t("saveError")}</p>}
      <ScheduleList state={state} />
    </PageBody>
    <ReminderDialogs state={state} />
  </Page>
}

