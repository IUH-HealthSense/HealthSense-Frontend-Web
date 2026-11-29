import { Skeleton } from "@/components/ui/skeleton"

const SUMMARY_SKELETON_KEYS = ["metric-1", "metric-2", "metric-3", "metric-4"] as const

function SummaryCardSkeleton() {
  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between h-[128px]">
      <header className="flex items-center justify-between">
        <Skeleton className="h-4 w-28 rounded-md" />
        <Skeleton className="h-8 w-8 rounded-xl" />
      </header>
      <footer>
        <Skeleton className="h-8 w-20 rounded-md mb-1" />
        <Skeleton className="h-3 w-36 rounded-md" />
      </footer>
    </article>
  )
}

function TrendChartSkeleton() {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <header className="flex items-center justify-between mb-6">
        <div>
          <Skeleton className="h-5 w-44 rounded-md mb-1.5" />
          <Skeleton className="h-3 w-64 rounded-md" />
        </div>
        <Skeleton className="h-6 w-24 rounded-full" />
      </header>
      <Skeleton className="h-[280px] w-full rounded-xl" />
    </section>
  )
}

export function StatisticsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Summary Cards Skeleton */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {SUMMARY_SKELETON_KEYS.map((key) => (
          <SummaryCardSkeleton key={key} />
        ))}
      </section>

      {/* Main Trend Chart Skeleton */}
      <TrendChartSkeleton />

      {/* Distribution Chart Skeleton */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs flex flex-col justify-between">
          <header>
            <Skeleton className="h-5 w-40 rounded-md mb-1.5" />
            <Skeleton className="h-3 w-56 rounded-md" />
          </header>
          <div className="h-[200px] my-4 flex items-center justify-center">
            <Skeleton className="h-36 w-36 rounded-full" />
          </div>
          <footer className="space-y-2 border-t border-slate-100 pt-3">
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-3/4 rounded-md" />
          </footer>
        </article>
      </section>
    </div>
  )
}
