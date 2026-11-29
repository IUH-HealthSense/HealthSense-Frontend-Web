import type { FinalSummaryAddendumResponse } from "@/types/consultation"
import { formatDate } from "./shared"

export function SummaryAddendaList({
  addenda,
  formatReason,
}: {
  addenda: FinalSummaryAddendumResponse[]
  formatReason: (reason: string) => string
}) {
  return (
    <div className="space-y-2">
      {addenda.map((addendum) => (
        <div
          key={addendum.id}
          className="p-3 rounded-lg bg-warning-50/60 border border-warning-200/60 text-xs"
        >
          <div className="flex items-center justify-between font-medium text-warning-950 mb-1">
            <span>{formatReason(addendum.reason)}</span>
            <span className="text-[10px] text-muted-foreground">{formatDate(addendum.createdAt)}</span>
          </div>
          <p className="text-foreground/90 whitespace-pre-wrap">{addendum.content}</p>
        </div>
      ))}
    </div>
  )
}
