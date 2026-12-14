import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"

export function PaymentUnverifiedNotice({ checking, hasPrevious, onCheck }: {
  checking: boolean
  hasPrevious: boolean
  onCheck: () => void
}) {
  const { t } = useTranslation("credits")
  return <div role="status" aria-live="polite" className="rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-900 space-y-2">
    <h2 className="font-semibold">{t(checking ? "verification.checking" : "verification.title")}</h2>
    <p>{t("verification.description")}</p>
    {hasPrevious && <p className="text-xs">{t("verification.lastKnown")}</p>}
    <Button type="button" variant="outline" disabled={checking} onClick={onCheck}>{t("verification.checkAgain")}</Button>
  </div>
}
