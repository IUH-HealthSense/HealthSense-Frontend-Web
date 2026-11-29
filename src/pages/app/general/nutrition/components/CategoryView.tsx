import { useState, useMemo } from "react"
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Ban,
  HeartPulse,
  LayoutGrid,
} from "lucide-react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"

import { PageBreadcrumb, PageSection } from "@/components/layout/page"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { FoodCard } from "./FoodCard"
import { FoodImage } from "./FoodImage"
import { ReferenceFoodBrowser } from "./ReferenceFoodBrowser"
import { FoodGroupIcon } from "../group-icons"
import { useNutritionGroup, useNutritionGroupFoods, useNutritionGroups } from "../hooks/use-nutrition"
import { nutritionUrl, useNutritionNav } from "../nutrition-nav"
import type { Food, FoodGroup, GuidanceType } from "@/types/nutrition"
import { currentIntlLocale } from "@/lib/i18n"
import { cn } from "@/lib/utils"

type GuidanceFilter = "ALL" | GuidanceType

const SKELETON_3 = ["sk-1", "sk-2", "sk-3"] as const
const SKELETON_4 = ["sk-1", "sk-2", "sk-3", "sk-4"] as const

interface FoodTypeSummary {
  name: string
  count: number
  sampleVariants: string
  thumb?: string
}

function buildFoodTypeSummaries(foods: Food[]): FoodTypeSummary[] {
  const names = Array.from(new Set(foods.map((f) => f.foodName)))
  return names.map((name) => {
    const variants = foods.filter((f) => f.foodName === name)
    return {
      name,
      count: variants.length,
      sampleVariants: variants.map((v) => v.foodNameSpecific).slice(0, 3).join(", "),
      thumb: variants.find((v) => v.imageUrl)?.imageUrl,
    }
  })
}

function computeGuidanceCounts(variants: Food[]) {
  return {
    all: variants.length,
    prioritize: variants.filter((v) => v.guidance === "PRIORITIZE").length,
    caution: variants.filter((v) => v.guidance === "CAUTION").length,
    limit: variants.filter((v) => v.guidance === "LIMIT").length,
  }
}

function CategoryHeader({
  category,
  selectedFoodName,
  onCloseCategory,
  onClearType,
}: {
  category: FoodGroup
  selectedFoodName: string | null
  onCloseCategory: () => void
  onClearType: () => void
}) {
  const { t } = useTranslation("nutrition")
  return (
    <header className="flex flex-col gap-3">
      <PageBreadcrumb
        items={[
          { label: t("category.allGroups"), onClick: onCloseCategory },
          selectedFoodName
            ? { label: category.name, onClick: onClearType }
            : { label: category.name },
          ...(selectedFoodName ? [{ label: selectedFoodName }] : []),
        ]}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0">
            <FoodGroupIcon icon={category.icon} />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 break-words">
              {selectedFoodName ?? category.name}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-3xl">
              {selectedFoodName
                ? t("category.variantsDescription", { food: selectedFoodName, group: category.name.toLowerCase() })
                : category.description}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onCloseCategory} className="text-xs gap-1.5 shrink-0">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t("category.backToGroups")}</span>
        </Button>
      </div>
    </header>
  )
}

function RecommendedFoodTypesBox({
  summaries,
  isLoading,
  onSelectType,
}: {
  summaries: FoodTypeSummary[]
  isLoading: boolean
  onSelectType: (type: string) => void
}) {
  const { t } = useTranslation("nutrition")
  if (!isLoading && summaries.length === 0) return null

  return (
    <div className="rounded-2xl border border-success-200 bg-success-50/60 p-4 sm:p-5 space-y-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-success-100 text-success-700 shrink-0">
          <HeartPulse className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-success-900">
            {t("category.recommendedTitle", { count: summaries.length })}
          </h3>
          <p className="text-sm text-success-800/80">{t("category.recommendedDescription")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {isLoading &&
          SKELETON_4.map((key) => <Skeleton key={key} className="h-36 rounded-2xl" />)}
        {summaries.map((item) => (
          <button
            key={item.name}
            type="button"
            onClick={() => onSelectType(item.name)}
            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-success-200 bg-white text-left shadow-xs transition hover:border-success-400 hover:shadow-md cursor-pointer"
          >
            <FoodImage
              src={item.thumb}
              alt={item.name}
              className="h-28 w-full"
              imgClassName="group-hover:scale-105"
            />
            <div className="flex flex-1 flex-col justify-between w-full p-4">
              <div className="w-full space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-foreground group-hover:text-success-700 transition-colors text-base">
                    {item.name}
                  </h4>
                  <span className="shrink-0 text-[11px] font-medium text-success-700 bg-success-50 px-2 py-0.5 rounded-full border border-success-200">
                    {t("category.itemCount", { count: item.count })}
                  </span>
                </div>
                {item.sampleVariants && (
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {t("category.includes", { items: item.sampleVariants })}
                    {item.count > 3 ? "..." : ""}
                  </p>
                )}
              </div>

              <div className="pt-3 mt-4 w-full border-t border-success-100 flex items-center justify-between text-xs text-success-700 font-medium">
                <span>{t("category.viewOptions")}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

function GuidanceFilterTabs({
  active,
  counts,
  onChange,
}: {
  active: GuidanceFilter
  counts: ReturnType<typeof computeGuidanceCounts>
  onChange: (next: GuidanceFilter) => void
}) {
  const { t } = useTranslation("nutrition")
  const tabs = [
    {
      value: "ALL" as const,
      label: t("common.all"),
      count: counts.all,
      visible: true,
      Icon: LayoutGrid,
      activeClass: "bg-slate-900 text-white shadow-xs",
      idleClass: "bg-white border border-slate-200 text-muted-foreground hover:text-foreground",
    },
    {
      value: "PRIORITIZE" as const,
      label: t("guidance.PRIORITIZE"),
      count: counts.prioritize,
      visible: counts.prioritize > 0,
      Icon: CheckCircle2,
      activeClass: "bg-success-600 text-white shadow-xs",
      idleClass: "bg-success-50/70 border border-success-200 text-success-800 hover:bg-success-100",
    },
    {
      value: "CAUTION" as const,
      label: t("guidance.CAUTION"),
      count: counts.caution,
      visible: counts.caution > 0,
      Icon: AlertTriangle,
      activeClass: "bg-warning-500 text-white shadow-xs",
      idleClass: "bg-warning-50/70 border border-warning-200 text-warning-800 hover:bg-warning-100",
    },
    {
      value: "LIMIT" as const,
      label: t("guidance.LIMIT"),
      count: counts.limit,
      visible: counts.limit > 0,
      Icon: Ban,
      activeClass: "bg-danger-600 text-white shadow-xs",
      idleClass: "bg-danger-50/70 border border-danger-200 text-danger-800 hover:bg-danger-100",
    },
  ]

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {tabs
        .filter((tab) => tab.visible)
        .map(({ value, label, count, Icon, activeClass, idleClass }) => (
          <button
            key={value}
            type="button"
            onClick={() => onChange(value)}
            className={cn(
              "px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition shrink-0 cursor-pointer flex items-center gap-1.5",
              active === value ? activeClass : idleClass
            )}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
            <span className="text-[11px] opacity-80">({count})</span>
          </button>
        ))}
    </div>
  )
}

function FoodVariantsSection({
  categoryName,
  selectedFoodName,
  variants,
  isLoading,
  guidanceFilter,
  onGuidanceChange,
  onClearType,
}: {
  categoryName: string
  selectedFoodName: string
  variants: Food[]
  isLoading: boolean
  guidanceFilter: GuidanceFilter
  onGuidanceChange: (next: GuidanceFilter) => void
  onClearType: () => void
}) {
  const { t } = useTranslation("nutrition")
  const counts = useMemo(() => computeGuidanceCounts(variants), [variants])
  const displayedVariants = useMemo(
    () => (guidanceFilter === "ALL" ? variants : variants.filter((v) => v.guidance === guidanceFilter)),
    [variants, guidanceFilter]
  )

  return (
    <div className="space-y-6">
      <PageSection
        title={t("category.optionsTitle", { food: selectedFoodName })}
        description={t("category.optionsDescription")}
        actions={
          <Button variant="outline" size="sm" onClick={onClearType} className="text-xs gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t("category.otherTypes", { group: categoryName.toLowerCase() })}</span>
          </Button>
        }
      />

      <GuidanceFilterTabs active={guidanceFilter} counts={counts} onChange={onGuidanceChange} />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SKELETON_3.map((key) => (
            <Skeleton key={key} className="h-80 rounded-2xl" />
          ))}
        </div>
      ) : displayedVariants.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedVariants.map((food) => (
            <FoodCard key={food.id} food={food} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-muted-foreground text-sm">
          {t("category.noVariants")}
        </div>
      )}
    </div>
  )
}

function OtherGroupsLinks({
  categories,
  currentCategoryId,
}: {
  categories: FoodGroup[]
  currentCategoryId: string
}) {
  const { t } = useTranslation("nutrition")
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {t("category.otherGroups")}
      </h3>
      <div className="flex flex-wrap gap-2">
        {categories
          .filter((c) => c.id !== currentCategoryId)
          .map((c) => (
            <Link
              key={c.id}
              to={nutritionUrl({ category: c.slug || c.id })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-medium text-slate-700 hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer"
            >
              <FoodGroupIcon icon={c.icon} className="w-3.5 h-3.5" />
              {c.name}
            </Link>
          ))}
      </div>
    </section>
  )
}

/**
 * Một nhóm thực phẩm, hiện ngay trong tab "Tra cứu thực phẩm" (?category=<slug>): các loại có khuyến nghị,
 * biến thể của loại đang chọn (?type=<tên loại>) và toàn bộ thực phẩm tham chiếu của nhóm.
 */
export function CategoryView({ categoryId }: { categoryId: string }) {
  const { t } = useTranslation("nutrition")
  const nav = useNutritionNav()
  const selectedFoodName = nav.type
  const [guidanceFilter, setGuidanceFilter] = useState<GuidanceFilter>("ALL")

  const selectType = (type: string | null) => {
    nav.selectType(type)
    setGuidanceFilter("ALL")
  }

  const { data: currentCategory, isLoading: isCategoryLoading } = useNutritionGroup(categoryId)
  const { data: categories = [] } = useNutritionGroups()
  const { data: foods = [], isLoading: isFoodsLoading } = useNutritionGroupFoods(categoryId)

  const summaries = useMemo(() => buildFoodTypeSummaries(foods), [foods])
  const allVariants = useMemo(
    () => (selectedFoodName ? foods.filter((f) => f.foodName === selectedFoodName) : []),
    [foods, selectedFoodName]
  )

  if (isCategoryLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-16 w-full max-w-xl rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SKELETON_3.map((key) => (
            <Skeleton key={key} className="h-64 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  if (!currentCategory) {
    return (
      <div className="max-w-md mx-auto p-6 text-center space-y-4">
        <p className="text-muted-foreground">{t("category.notFound")}</p>
        <Button onClick={nav.closeCategory}>{t("category.backToGroups")}</Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CategoryHeader
        category={currentCategory}
        selectedFoodName={selectedFoodName}
        onCloseCategory={nav.closeCategory}
        onClearType={() => selectType(null)}
      />

      {!selectedFoodName ? (
        <PageSection
          title={t("category.allFoodsTitle", {
            value: (currentCategory.foodCount ?? 0).toLocaleString(currentIntlLocale()),
          })}
          description={t("category.allFoodsDescription")}
        >
          <RecommendedFoodTypesBox
            summaries={summaries}
            isLoading={isFoodsLoading}
            onSelectType={selectType}
          />
          <ReferenceFoodBrowser fixedGroup={currentCategory.id} layout="cards" />
        </PageSection>
      ) : (
        <FoodVariantsSection
          categoryName={currentCategory.name}
          selectedFoodName={selectedFoodName}
          variants={allVariants}
          isLoading={isFoodsLoading}
          guidanceFilter={guidanceFilter}
          onGuidanceChange={setGuidanceFilter}
          onClearType={() => selectType(null)}
        />
      )}

      <OtherGroupsLinks categories={categories} currentCategoryId={currentCategory.id} />
    </div>
  )
}
