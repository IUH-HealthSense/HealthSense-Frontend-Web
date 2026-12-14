import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import type { SummaryAutosaveState } from "../hooks/summary-autosave"
import { formatDate } from "./shared"

export function SummaryAutosaveStatus({ state, errorMessage, onRetry, onUseServer, onKeepLocal }: {
  state: SummaryAutosaveState
  errorMessage?: string
  onRetry: () => void
  onUseServer: () => void
  onKeepLocal: () => void
}) {
  const { t } = useTranslation("consultation")
  const attention = state.phase === "error" || state.phase === "conflict"
  return <div className={`space-y-2 rounded-lg border p-3 text-xs ${attention ? "border-amber-300 bg-amber-50 text-amber-950" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
    <p role="status" className="font-semibold">{state.finalizationError
      ? t("finalSummaryTab.autosave.finalizeError") : t(`finalSummaryTab.autosave.${state.phase}`)}</p>
    {state.savedAt && <p>{t("finalSummaryTab.autosave.savedAt", { date: formatDate(state.savedAt) })}</p>}
    {state.recovered && <p>{t("finalSummaryTab.autosave.recovered")}</p>}
    {!state.backupAvailable && <p role="alert">{t("finalSummaryTab.autosave.backupUnavailable")}</p>}
    {state.phase === "error" && <>
      {errorMessage && <p>{errorMessage}</p>}
      {state.finalizationError ? <p>{t("finalSummaryTab.autosave.finalizeErrorHint")}</p>
        : state.backupAvailable && <p>{t("finalSummaryTab.autosave.errorHint")}</p>}
      <Button type="button" variant="outline" size="sm" disabled={state.finalizing} onClick={onRetry}>{t("finalSummaryTab.retry")}</Button>
    </>}
    {state.phase === "conflict" && <>
      <p>{t("finalSummaryTab.autosave.conflictHint")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onUseServer}>{t("finalSummaryTab.autosave.useServer")}</Button>
        {state.summary?.status !== "FINALIZED" && <Button type="button" variant="outline" size="sm" onClick={onKeepLocal}>{t("finalSummaryTab.autosave.keepLocal")}</Button>}
      </div>
    </>}
  </div>
}
