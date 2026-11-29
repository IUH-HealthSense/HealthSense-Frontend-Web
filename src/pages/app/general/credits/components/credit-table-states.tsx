import type { ReactNode } from "react"
import { AlertCircle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const SKELETON_ROWS = ["sk-1", "sk-2", "sk-3", "sk-4", "sk-5"] as const

export function CreditTableSkeleton({ rounded = false }: { rounded?: boolean }) {
  const rowRadius = rounded ? "rounded-xl" : ""
  return (
    <div className="space-y-3">
      <Skeleton className={cn("h-10 w-full", rowRadius)} />
      {SKELETON_ROWS.map((key) => (
        <Skeleton key={key} className={cn("h-14 w-full", rowRadius)} />
      ))}
    </div>
  )
}

export function CreditTableErrorCard({
  title,
  error,
  retryLabel,
  onRetry,
  className,
}: {
  title: string
  error: string
  retryLabel: string
  onRetry: () => void
  className?: string
}) {
  return (
    <Card className={cn("border-danger-200 bg-danger-50/50 p-6 text-center", className)}>
      <div className="max-w-md mx-auto space-y-3">
        <AlertCircle className="h-8 w-8 text-danger-600 mx-auto" />
        <h3 className="text-sm font-semibold text-danger-800">{title}</h3>
        <p className="text-xs text-danger-600">{error}</p>
        <Button variant="outline" size="sm" onClick={onRetry} className="gap-1.5 mt-2">
          <RefreshCw className="h-3.5 w-3.5" /> {retryLabel}
        </Button>
      </div>
    </Card>
  )
}

export function CreditTableEmptyCard({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
  className?: string
}) {
  return (
    <Card className={cn("border-dashed border-border p-12 text-center", className)}>
      <div className="max-w-md mx-auto space-y-3">
        {icon}
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
        {action}
      </div>
    </Card>
  )
}
