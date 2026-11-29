import type { ComponentType } from "react"
import { HelpCircle } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export interface MemberSummaryCardItem {
  id: string
  title: string
  value: string
  description: string
  icon: ComponentType<{ className?: string }>
  iconColor: string
  accentBorder: string
  topBar?: string
  tooltip: string | null
}

function CardHelpTooltip({ label, content }: { label: string; content: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="text-slate-400 hover:text-slate-600 shrink-0"
          aria-label={label}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-xs text-xs font-normal">
        {content}
      </TooltipContent>
    </Tooltip>
  )
}

export function MemberSummaryCardGrid({
  cards,
  cardClassName,
}: {
  cards: MemberSummaryCardItem[]
  cardClassName?: string
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.id}
              className={`relative overflow-hidden rounded-2xl border ${card.accentBorder} bg-white p-5 flex flex-col justify-between ${cardClassName ?? "shadow-xs transition hover:shadow-sm"}`}
            >
              {card.topBar && (
                <div
                  className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.topBar}`}
                  aria-hidden="true"
                />
              )}
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                    {card.title}
                  </span>
                  {card.tooltip && (
                    <CardHelpTooltip label={card.title} content={card.tooltip} />
                  )}
                </div>
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${card.iconColor}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-4">
                <div className="text-2xl font-bold tracking-tight text-slate-900">
                  {card.value}
                </div>
                <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                  {card.description}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </TooltipProvider>
  )
}
