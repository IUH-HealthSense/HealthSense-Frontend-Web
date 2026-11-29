import { useState } from "react"
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Heart,
  Pill,
  Plus,
  Scale,
  Sparkles,
  Zap,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { DetailDialog, DetailDialogSkeleton } from "./DetailDialog"
import { FoodImage } from "./FoodImage"
import { GuidanceBadge } from "./GuidanceBadge"
import { useNutritionFood } from "../hooks/use-nutrition"
import { useNutritionNav, useRetainedId } from "../nutrition-nav"
import { extractNutrientsForLog, useFoodLogStore } from "../food-log-store"
import type { EvidenceSource, EvidenceSourceType, Food, NutrientValue } from "@/types/nutrition"
import { cn } from "@/lib/utils"

const KEY_NUTRIENT_CODES = [
  "energy",
  "protein",
  "carbohydrate",
  "fat_total",
  "fat_saturated",
  "sodium",
  "potassium",
  "magnesium",
]

const SOURCE_TYPE_CLASSES: Record<EvidenceSourceType, string> = {
  GUIDELINE: "bg-primary-50 text-primary-700 border-primary-200",
  SYSTEMATIC_REVIEW: "bg-primary-50 text-primary-700 border-primary-200",
  META_ANALYSIS: "bg-primary-50 text-primary-700 border-primary-200",
  RCT: "bg-success-50 text-success-700 border-success-200",
  OTHER: "bg-slate-50 text-slate-700 border-slate-200",
}

function GuidanceSummaryCard({ food }: { food: Food }) {
  if (!food.description && !food.guidanceTitle && !food.guidanceReason) {
    return null
  }
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-6 shadow-xs space-y-4">
      {food.description && (
        <p className="text-sm text-slate-600 leading-relaxed">{food.description}</p>
      )}
      {(food.guidanceTitle || food.guidanceReason) && (
        <div className="rounded-2xl bg-gradient-to-br from-slate-50 to-primary/5 p-4 border border-slate-200/80 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Sparkles className="w-4 h-4 text-primary" />
            <span>{food.guidanceTitle}</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{food.guidanceReason}</p>
        </div>
      )}
    </div>
  )
}

function GuidanceNutritionCard({
  food,
  showAllNutrients,
  onToggleNutrients,
  onAddFood,
}: {
  food: Food
  showAllNutrients: boolean
  onToggleNutrients: () => void
  onAddFood: () => void
}) {
  const { t } = useTranslation("nutrition")
  const keyNutrients = food.nutrients.filter((n) => KEY_NUTRIENT_CODES.includes(n.nutrientCode))
  const otherNutrients = food.nutrients.filter((n) => !KEY_NUTRIENT_CODES.includes(n.nutrientCode))

  return (
    <Card className="rounded-2xl border-slate-200/80 shadow-xs overflow-hidden">
      <CardHeader className="bg-slate-50/60 border-b border-slate-100 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg font-bold">{t("foodDetail.nutritionTitle")}</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">{t("foodDetail.nutritionSubtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
              {t("foodDetail.per100g")}
            </span>
            <Button
              type="button"
              size="sm"
              onClick={onAddFood}
              className="h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              {t("foodLog.addButton")}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {keyNutrients.map((item: NutrientValue) => (
            <div
              key={item.nutrientCode}
              className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col justify-between"
            >
              <span className="text-xs text-muted-foreground font-normal line-clamp-1">{item.name}</span>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl font-bold text-slate-900">{item.amount}</span>
                <span className="text-xs font-medium text-muted-foreground">{item.unit}</span>
              </div>
            </div>
          ))}
        </div>

        {otherNutrients.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleNutrients}
              className="w-full text-xs text-primary font-medium hover:bg-primary/5 flex items-center justify-center gap-1.5 h-9"
            >
              <span>
                {showAllNutrients
                  ? t("foodDetail.collapseNutrients")
                  : t("foodDetail.showMoreNutrients", { count: otherNutrients.length })}
              </span>
              {showAllNutrients ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>

            {showAllNutrients && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 animate-in fade-in duration-200">
                {otherNutrients.map((item: NutrientValue) => (
                  <div
                    key={item.nutrientCode}
                    className="p-2.5 rounded-xl bg-slate-50/70 border border-slate-100 flex items-center justify-between text-xs"
                  >
                    <span className="text-muted-foreground">{item.name}</span>
                    <span className="font-semibold text-slate-800">
                      {item.amount} {item.unit}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function HealthMeaningSection({ food }: { food: Food }) {
  const { t } = useTranslation("nutrition")
  const contextCards = [
    {
      id: "cardio",
      content: food.cardiovascularContext,
      title: t("foodDetail.cardiovascular"),
      Icon: Heart,
      cardClass: "border-danger-100 bg-gradient-to-br from-danger-50/40 to-transparent",
      titleClass: "text-danger-900",
      iconClass: "text-danger-600",
    },
    {
      id: "af",
      content: food.afContext,
      title: t("foodDetail.af"),
      Icon: Zap,
      cardClass: "border-warning-100 bg-gradient-to-br from-warning-50/40 to-transparent",
      titleClass: "text-warning-900",
      iconClass: "text-warning-600",
    },
    {
      id: "med",
      content: food.medicationContext,
      title: t("foodDetail.medication"),
      Icon: Pill,
      cardClass: "border-primary-100 bg-gradient-to-br from-primary-50/40 to-transparent md:col-span-2",
      titleClass: "text-primary-900",
      iconClass: "text-primary-600",
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Heart className="w-5 h-5 text-danger-500 fill-danger-500" />
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">{t("foodDetail.healthMeaning")}</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {contextCards
          .filter((card) => Boolean(card.content))
          .map(({ id, content, title, Icon, cardClass, titleClass, iconClass }) => (
            <Card key={id} className={cn("rounded-2xl", cardClass)}>
              <CardHeader className="pb-2">
                <CardTitle className={cn("text-sm sm:text-base font-semibold flex items-center gap-2", titleClass)}>
                  <Icon className={cn("w-4 h-4", iconClass)} />
                  <span>{title}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{content}</p>
              </CardContent>
            </Card>
          ))}
      </div>
    </div>
  )
}

function EvidenceSourcesSection({ sources }: { sources?: EvidenceSource[] }) {
  const { t } = useTranslation("nutrition")
  if (!sources || sources.length === 0) return null

  return (
    <div className="space-y-4 pt-4 border-t border-slate-200/60">
      <div className="flex items-center gap-2">
        <FileText className="w-5 h-5 text-primary" />
        <h2 className="text-lg font-bold text-slate-900">{t("foodDetail.evidenceTitle")}</h2>
      </div>
      <p className="text-xs text-muted-foreground -mt-2">{t("foodDetail.evidenceDescription")}</p>

      <div className="space-y-3">
        {sources.map((source) => {
          const sourceType: EvidenceSourceType =
            source.sourceType in SOURCE_TYPE_CLASSES ? source.sourceType : "OTHER"
          return (
            <div
              key={source.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={cn(
                    "text-[11px] font-medium px-2.5 py-0.5 rounded-full border",
                    SOURCE_TYPE_CLASSES[sourceType]
                  )}
                >
                  {t(`foodDetail.evidenceType.${sourceType}`)}
                </span>
                {source.year && (
                  <span className="text-xs text-muted-foreground">
                    {t("foodDetail.year", { year: source.year })}
                  </span>
                )}
              </div>

              <h3 className="font-semibold text-xs sm:text-sm text-slate-900 leading-snug">
                {source.title}
              </h3>

              {(source.authors || source.journal) && (
                <p className="text-xs text-muted-foreground">
                  {source.authors && <span>{source.authors}</span>}
                  {source.journal && (
                    <span className="font-medium italic text-slate-600"> — {source.journal}</span>
                  )}
                </p>
              )}

              {source.summary && (
                <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 leading-relaxed">
                  {source.summary}
                </p>
              )}

              {source.url && (
                <div className="pt-1">
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary hover:underline inline-flex items-center gap-1 font-medium"
                  >
                    <span>{t("foodDetail.viewSource")}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Popup chi tiết một món có khuyến nghị tim mạch (mở bằng ?food=<id> trên trang dinh dưỡng). */
export function GuidanceFoodDialog() {
  const { t } = useTranslation("nutrition")
  const { toast } = useToast()
  const addEntry = useFoodLogStore((s) => s.addEntry)
  const nav = useNutritionNav()
  const open = nav.foodId != null
  const foodId = useRetainedId(nav.foodId)
  const [expandedFoodId, setExpandedFoodId] = useState<string | null>(null)

  const { data: food, isLoading } = useNutritionFood(foodId ?? undefined)

  if (!foodId) return null

  if (isLoading || !food) {
    return (
      <DetailDialog
        open={open}
        onClose={nav.closeDetail}
        title={isLoading ? t("detail.loading") : t("foodDetail.notFoundTitle")}
        description={isLoading ? undefined : t("foodDetail.notFoundDescription")}
      >
        {isLoading && <DetailDialogSkeleton />}
      </DetailDialog>
    )
  }

  const showAllNutrients = expandedFoodId === food.id
  const handleAddFood = () => {
    const vals = extractNutrientsForLog(food.nutrients, 1)
    addEntry({
      name: food.foodNameSpecific,
      grams: 100,
      ...vals,
      source: "guidance",
    })
    toast({
      title: t("foodLog.addedTitle"),
      description: t("foodLog.addedDescription", {
        name: food.foodNameSpecific,
        kcal: Math.round(vals.energyKcal),
      }),
    })
  }

  return (
    <DetailDialog
      open={open}
      onClose={nav.closeDetail}
      title={food.foodNameSpecific}
      description={food.sourceDescription ? t("foodDetail.fnddsSource", { source: food.sourceDescription }) : undefined}
      meta={
        <>
          <button
            type="button"
            onClick={() => nav.openCategory(food.group)}
            className="text-xs font-semibold text-primary bg-primary/10 px-2.5 py-0.5 rounded-md hover:bg-primary/15 transition-colors cursor-pointer"
          >
            {food.groupName}
          </button>
          {food.foodName !== food.foodNameSpecific && (
            <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md">
              {t("foodDetail.type", { name: food.foodName })}
            </span>
          )}
          {food.guidance && <GuidanceBadge type={food.guidance} size="md" />}
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md">
            <Scale className="w-3 h-3 text-primary" />
            {t("foodDetail.standardServing")}
          </span>
        </>
      }
      footer={t("foodDetail.footer")}
    >
      <FoodImage
        src={food.imageUrl}
        alt={food.foodNameSpecific}
        className="h-48 sm:h-56 w-full rounded-2xl border border-slate-200/80"
      />
      <GuidanceSummaryCard food={food} />
      <GuidanceNutritionCard
        food={food}
        showAllNutrients={showAllNutrients}
        onToggleNutrients={() => setExpandedFoodId(showAllNutrients ? null : food.id)}
        onAddFood={handleAddFood}
      />
      <HealthMeaningSection food={food} />
      <EvidenceSourcesSection sources={food.evidenceSources} />
    </DetailDialog>
  )
}
