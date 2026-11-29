import { Link, useSearchParams } from "react-router-dom"
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { currentIntlLocale } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { FoodGroup, ReferenceFoodSource, ReferenceFoodSummary } from "@/types/nutrition"
import { formatNutrientAmount } from "../format"
import { FoodGroupIcon } from "../group-icons"
import { useNutritionGroups, useReferenceFoods } from "../hooks/use-nutrition"
import { useDetailLink } from "../nutrition-nav"
import { REFERENCE_SOURCES } from "../sources"
import { DietAdviceBadge } from "./DietAdvice"
import { FoodImage } from "./FoodImage"

const PAGE_SIZE = 20
const ALL_GROUPS = "__all__"
const FILTER_KEYS = ["q", "source", "group", "page"] as const
const SOURCE_ORDER: ReferenceFoodSource[] = ["VN_FCT", "USDA_FNDDS"]
const LOADING_KEYS = ["sk-1", "sk-2", "sk-3", "sk-4", "sk-5", "sk-6", "sk-7", "sk-8"] as const

const SUMMARY_COLUMNS = [
  { key: "energyKcal", unit: "kcal" },
  { key: "proteinG", unit: "g" },
  { key: "carbohydrateG", unit: "g" },
  { key: "fatTotalG", unit: "g" },
] as const

interface ReferenceFoodBrowserProps {
  /** Cố định một nhóm (trang của nhóm): ẩn ô chọn nhóm và không ghi nhóm lên URL */
  fixedGroup?: string
  /** "list": hàng dạng bảng (trang cơ sở dữ liệu); "cards": lưới thẻ (trang nhóm) */
  layout?: "list" | "cards"
}

interface FilterState {
  q: string
  source?: ReferenceFoodSource
  group: string
  page: number
}

function parseSource(value: string | null): ReferenceFoodSource | undefined {
  return value === "VN_FCT" || value === "USDA_FNDDS" ? value : undefined
}

function buildNextSearchParams(
  current: URLSearchParams,
  merged: FilterState,
  fixedGroup?: string
): URLSearchParams {
  const params = new URLSearchParams(current)
  FILTER_KEYS.forEach((key) => params.delete(key))
  if (merged.q) params.set("q", merged.q)
  if (merged.source) params.set("source", merged.source)
  if (merged.group && !fixedGroup) params.set("group", merged.group)
  if (merged.page > 1) params.set("page", String(merged.page))
  return params
}

function computeSourceOptions(groups: FoodGroup[], fixedGroup: string | undefined, allSourcesLabel: string) {
  const countedGroups = fixedGroup
    ? groups.filter((g) => g.id === fixedGroup || g.slug === fixedGroup)
    : groups
  const countBySource = (s?: ReferenceFoodSource) =>
    countedGroups.reduce((sum, g) => sum + (s ? (g.sourceCounts[s] ?? 0) : g.foodCount), 0)

  return [
    { value: undefined as ReferenceFoodSource | undefined, label: allSourcesLabel, count: countBySource() },
    ...SOURCE_ORDER.map((s) => ({
      value: s as ReferenceFoodSource | undefined,
      label: REFERENCE_SOURCES[s].short,
      count: countBySource(s),
    })),
  ]
}

function computeGroupOptions(groups: FoodGroup[], source: ReferenceFoodSource | undefined, currentGroup: string) {
  return groups
    .map((g) => ({ ...g, count: source ? (g.sourceCounts[source] ?? 0) : g.foodCount }))
    .filter((g) => g.count > 0 || g.id === currentGroup)
}

function ReferenceFilterControls({
  q,
  group,
  source,
  fixedGroup,
  groups,
  totalElements,
  onUpdateParams,
  onClearFilters,
}: {
  q: string
  group: string
  source?: ReferenceFoodSource
  fixedGroup?: string
  groups: FoodGroup[]
  totalElements?: number
  onUpdateParams: (next: Partial<FilterState>) => void
  onClearFilters: () => void
}) {
  const { t } = useTranslation("nutrition")
  const locale = currentIntlLocale()
  const sourceOptions = computeSourceOptions(groups, fixedGroup, t("referenceBrowser.allSources"))
  const groupOptions = computeGroupOptions(groups, source, group)
  const hasActiveFilters = Boolean(q || (group && !fixedGroup) || source)

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = new FormData(event.currentTarget).get("q")
    onUpdateParams({ q: typeof value === "string" ? value.trim() : "", page: 1 })
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {sourceOptions.map((option) => (
          <button
            key={option.label}
            type="button"
            onClick={() => onUpdateParams({ source: option.value, page: 1 })}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors",
              source === option.value
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white border-slate-200 text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
            {option.count > 0 && <span className="ml-1 opacity-70">({option.count.toLocaleString(locale)})</span>}
          </button>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              key={q}
              name="q"
              defaultValue={q}
              placeholder={t("referenceBrowser.placeholder")}
              className="pl-10 h-11 rounded-2xl bg-white"
            />
          </div>
          <Button type="submit" className="h-11 rounded-2xl px-5">
            {t("referenceBrowser.search")}
          </Button>
        </form>
        {!fixedGroup && (
          <Select
            value={group || ALL_GROUPS}
            onValueChange={(value) => onUpdateParams({ group: value === ALL_GROUPS ? "" : value, page: 1 })}
          >
            <SelectTrigger className="h-11 rounded-2xl md:w-72 bg-white">
              <SelectValue placeholder={t("referenceBrowser.allGroups")} />
            </SelectTrigger>
            <SelectContent className="max-h-80">
              <SelectItem value={ALL_GROUPS}>{t("referenceBrowser.allGroups")}</SelectItem>
              {groupOptions.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  <span className="inline-flex items-center gap-2">
                    <FoodGroupIcon icon={g.icon} className="w-4 h-4 shrink-0" />
                    {g.name} ({g.count.toLocaleString(locale)})
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {totalElements !== undefined
            ? t("referenceBrowser.resultCount", {
                count: totalElements,
                value: totalElements.toLocaleString(locale),
              })
            : t("referenceBrowser.loading")}
          {q && (
            <>
              {" "}
              {t("referenceBrowser.forQuery")}{" "}
              <span className="font-medium text-foreground">&ldquo;{q}&rdquo;</span>
            </>
          )}
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1 text-primary font-medium hover:underline cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            {t("referenceBrowser.clearFilters")}
          </button>
        )}
      </div>
    </>
  )
}

function ReferenceFoodCardsGrid({
  foods,
  isFetching,
}: {
  foods: ReferenceFoodSummary[]
  isFetching: boolean
}) {
  const { t } = useTranslation("nutrition")
  const detailLink = useDetailLink()

  return (
    <div
      className={cn(
        "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 transition-opacity",
        isFetching && "opacity-60"
      )}
    >
      {foods.map((food) => (
        <Link
          key={food.id}
          {...detailLink("ref", food.id)}
          className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition hover:border-primary-300 hover:shadow-md"
        >
          <FoodImage
            src={food.imageUrl}
            alt={food.displayName}
            className="h-28 w-full"
            imgClassName="group-hover:scale-105"
          >
            <span className="absolute right-2.5 top-2.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs">
              {REFERENCE_SOURCES[food.source].short}
            </span>
          </FoodImage>
          <div className="flex flex-1 flex-col p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors line-clamp-2">
                {food.displayName}
              </h3>
              {!food.imageUrl && (
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                  {REFERENCE_SOURCES[food.source].short}
                </span>
              )}
            </div>
            {food.localName && food.localName !== food.displayName && (
              <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{food.localName}</p>
            )}
            <DietAdviceBadge advice={food.advice} className="mt-2 self-start" />
            <div className="mt-auto pt-3">
              <dl className="pt-3 grid grid-cols-4 gap-2 border-t border-slate-100">
                {SUMMARY_COLUMNS.map((col) => (
                  <div key={col.key} className="min-w-0">
                    <dt className="text-[10px] text-muted-foreground truncate">
                      {t(`referenceBrowser.columns.${col.key}`)}
                    </dt>
                    <dd className="text-xs font-semibold text-slate-700">
                      {formatNutrientAmount(food[col.key])}
                      <span className="ml-0.5 font-normal text-muted-foreground">{col.unit}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}

function ReferenceFoodListView({
  foods,
  fixedGroup,
  isFetching,
}: {
  foods: ReferenceFoodSummary[]
  fixedGroup?: string
  isFetching: boolean
}) {
  const { t } = useTranslation("nutrition")
  const detailLink = useDetailLink()

  return (
    <div className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
      <div className="hidden md:grid grid-cols-[1fr_repeat(4,6.5rem)] gap-3 px-4 pb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <span>{t("referenceBrowser.foodColumn")}</span>
        {SUMMARY_COLUMNS.map((col) => (
          <span key={col.key} className="text-right">
            {t(`referenceBrowser.columns.${col.key}`)} ({col.unit})
          </span>
        ))}
      </div>
      <ul className="space-y-2">
        {foods.map((food) => {
          const subtitle = [
            food.localName && food.localName !== food.displayName ? food.localName : null,
            fixedGroup ? null : food.groupName,
          ]
            .filter(Boolean)
            .join(" · ")

          return (
            <li key={food.id}>
              <Link
                {...detailLink("ref", food.id)}
                className="group grid grid-cols-2 md:grid-cols-[1fr_repeat(4,6.5rem)] gap-x-3 gap-y-2 items-center rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs hover:border-primary/50"
              >
                <div className="col-span-2 md:col-span-1 flex items-center gap-3 min-w-0">
                  <FoodImage
                    src={food.imageUrl}
                    alt={food.displayName}
                    className="h-11 w-11 shrink-0 rounded-xl border border-slate-100"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <p className="font-medium text-sm text-slate-900 group-hover:text-primary truncate">
                        {food.displayName}
                      </p>
                      <span className="shrink-0 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600">
                        {REFERENCE_SOURCES[food.source].short}
                      </span>
                      <DietAdviceBadge advice={food.advice} />
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>
                  </div>
                </div>
                {SUMMARY_COLUMNS.map((col) => (
                  <p key={col.key} className="text-xs md:text-sm md:text-right text-slate-700">
                    <span className="md:hidden text-muted-foreground">
                      {t(`referenceBrowser.columns.${col.key}`)}:{" "}
                    </span>
                    <span className="font-semibold">{formatNutrientAmount(food[col.key])}</span>
                    <span className="md:hidden text-muted-foreground"> {col.unit}</span>
                  </p>
                ))}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function ReferenceResultsArea({
  isError,
  isLoading,
  isFetching,
  foods,
  layout,
  fixedGroup,
  onRetry,
}: {
  isError: boolean
  isLoading: boolean
  isFetching: boolean
  foods: ReferenceFoodSummary[]
  layout: "list" | "cards"
  fixedGroup?: string
  onRetry: () => void
}) {
  const { t } = useTranslation("nutrition")

  if (isError) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-muted-foreground space-y-2">
        <p>{t("referenceBrowser.loadError")}</p>
        <button type="button" onClick={onRetry} className="text-primary font-medium hover:underline cursor-pointer">
          {t("common.retry")}
        </button>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        {LOADING_KEYS.map((key) => (
          <Skeleton key={key} className="h-16 rounded-2xl" />
        ))}
      </div>
    )
  }

  if (foods.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-muted-foreground space-y-1">
        <p>{t("referenceBrowser.empty")}</p>
        <p className="text-xs">{t("referenceBrowser.emptyHint")}</p>
      </div>
    )
  }

  return layout === "cards" ? (
    <ReferenceFoodCardsGrid foods={foods} isFetching={isFetching} />
  ) : (
    <ReferenceFoodListView foods={foods} fixedGroup={fixedGroup} isFetching={isFetching} />
  )
}

/**
 * Tra cứu dữ liệu dinh dưỡng tham chiếu (Bảng TPTP Việt Nam 2007 + USDA FNDDS): chọn nguồn, ô tìm,
 * lọc nhóm chung, danh sách và phân trang. Từ khóa, nguồn, nhóm và trang nằm trên URL để Back giữ được
 * kết quả; các tham số khác của trang chứa nó (ví dụ `tab`) được giữ nguyên.
 */
export function ReferenceFoodBrowser({ fixedGroup, layout = "list" }: ReferenceFoodBrowserProps = {}) {
  const { t } = useTranslation("nutrition")
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get("q") ?? ""
  const group = fixedGroup ?? searchParams.get("group") ?? ""
  const source = parseSource(searchParams.get("source"))
  const page = Math.max(1, Number(searchParams.get("page")) || 1)

  const { data: groups = [] } = useNutritionGroups()
  const { data, isLoading, isError, isFetching, refetch } = useReferenceFoods({
    q: q || undefined,
    group: group || undefined,
    source,
    page,
    size: PAGE_SIZE,
  })

  const updateParams = (next: Partial<FilterState>) => {
    const merged: FilterState = { q, source, group, page, ...next }
    setSearchParams(buildNextSearchParams(searchParams, merged, fixedGroup))
  }

  const clearFilters = () => {
    const params = new URLSearchParams(searchParams)
    FILTER_KEYS.forEach((key) => params.delete(key))
    setSearchParams(params)
  }

  const foods = data?.content ?? []
  const totalPages = data?.totalPages ?? 0

  return (
    <div className="space-y-4">
      <ReferenceFilterControls
        q={q}
        group={group}
        source={source}
        fixedGroup={fixedGroup}
        groups={groups}
        totalElements={data?.totalElements}
        onUpdateParams={updateParams}
        onClearFilters={clearFilters}
      />

      <ReferenceResultsArea
        isError={isError}
        isLoading={isLoading}
        isFetching={isFetching}
        foods={foods}
        layout={layout}
        fixedGroup={fixedGroup}
        onRetry={() => refetch()}
      />

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => updateParams({ page: page - 1 })}
            className="rounded-xl gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            {t("referenceBrowser.prev")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {t("referenceBrowser.page", { page, total: totalPages })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => updateParams({ page: page + 1 })}
            className="rounded-xl gap-1"
          >
            {t("referenceBrowser.next")}
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
