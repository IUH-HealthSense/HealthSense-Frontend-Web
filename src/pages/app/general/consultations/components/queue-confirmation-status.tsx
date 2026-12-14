import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import type { ConfirmationPhase } from "../hooks/queue-confirmation"

export function QueueConfirmationStatus({ phase, onCheck }: {
  phase: ConfirmationPhase
  onCheck: () => void
}) {
  const { t } = useTranslation("consultation")
  if (phase === "idle") return null
  const unknown = phase === "unknown"
  return <div role="status" aria-live="polite" className="rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-900">
    <p className="font-semibold">{t(`confirmationStatus.${phase}`)}</p>
    {unknown && <>
      <p className="mt-1">{t("confirmationStatus.unknownDescription")}</p>
      <Button type="button" variant="outline" className="mt-3" onClick={onCheck}>
        {t("confirmationStatus.checkAgain")}
      </Button>
    </>}
  </div>
}
