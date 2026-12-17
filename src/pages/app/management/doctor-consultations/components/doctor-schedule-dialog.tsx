import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { Calendar, Clock, Globe, AlertCircle, ShieldCheck } from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type {
  DoctorCareProfileResponse,
  DoctorAvailabilitySlot,
  DayOfWeek,
} from "@/types/consultation"

interface DoctorScheduleDialogProps {
  isOpen: boolean
  onClose: () => void
  currentProfile: DoctorCareProfileResponse | null
}

// labelKey: khoá i18n trong namespace "management", dịch lúc render
const DAYS_OF_WEEK: { labelKey: string; value: DayOfWeek }[] = [
  { labelKey: "doctorConsultations.scheduleDialog.days.monday", value: "MONDAY" },
  { labelKey: "doctorConsultations.scheduleDialog.days.tuesday", value: "TUESDAY" },
  { labelKey: "doctorConsultations.scheduleDialog.days.wednesday", value: "WEDNESDAY" },
  { labelKey: "doctorConsultations.scheduleDialog.days.thursday", value: "THURSDAY" },
  { labelKey: "doctorConsultations.scheduleDialog.days.friday", value: "FRIDAY" },
  { labelKey: "doctorConsultations.scheduleDialog.days.saturday", value: "SATURDAY" },
  { labelKey: "doctorConsultations.scheduleDialog.days.sunday", value: "SUNDAY" },
]

const SPECIALTY_LABEL_KEYS: Record<string, string> = {
  GENERAL_PRACTICE: "doctorConsultations.scheduleDialog.specialties.generalPractice",
  CARDIOLOGY: "doctorConsultations.scheduleDialog.specialties.cardiology",
  INTERNAL_MEDICINE: "doctorConsultations.scheduleDialog.specialties.internalMedicine",
  OTHER: "doctorConsultations.scheduleDialog.specialties.other",
}

function getSpecialtyLabel(specialty: string | null | undefined, t: TFunction<"management">) {
  if (!specialty) {
    return t("doctorConsultations.scheduleDialog.specialties.notConfigured")
  }

  const translationKey = SPECIALTY_LABEL_KEYS[specialty]
  return translationKey ? t(translationKey) : specialty.replaceAll("_", " ")
}

function ManagedProfileSection({
  currentProfile,
}: {
  currentProfile: DoctorCareProfileResponse | null
}) {
  const { t } = useTranslation("management")

  if (!currentProfile) {
    return (
      <div className="p-4 bg-warning-500/10 border border-warning-300 rounded-xl space-y-2 text-warning-800 text-xs">
        <div className="flex items-center gap-1.5 font-bold">
          <AlertCircle className="w-4 h-4 text-warning-600" />
          <span>{t("doctorConsultations.scheduleDialog.noProfile.title")}</span>
        </div>
        <p className="leading-relaxed">
          {t("doctorConsultations.scheduleDialog.noProfile.description")}
        </p>
      </div>
    )
  }

  return (
    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <ShieldCheck className="w-4 h-4 text-success-600" />
          <span>{t("doctorConsultations.scheduleDialog.managedProfile.title")}</span>
        </div>
        <Badge variant="outline" className="text-slate-500 text-[10px]">
          {t("doctorConsultations.scheduleDialog.managedProfile.readOnly")}
        </Badge>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <span className="text-slate-500 block">
            {t("doctorConsultations.scheduleDialog.managedProfile.specialty")}
          </span>
          <strong className="text-slate-800 font-medium">
            {getSpecialtyLabel(currentProfile.specialty, t)}
          </strong>
        </div>
        <div>
          <span className="text-slate-500 block">
            {t("doctorConsultations.scheduleDialog.managedProfile.oneOnOne")}
          </span>
          <strong
            className={
              currentProfile.acceptsOneOnOneCare
                ? "text-success-700 font-medium"
                : "text-slate-600 font-medium"
            }
          >
            {currentProfile.acceptsOneOnOneCare
              ? t("doctorConsultations.scheduleDialog.managedProfile.accepts")
              : t("doctorConsultations.scheduleDialog.managedProfile.notAccepts")}
          </strong>
        </div>
        <div>
          <span className="text-slate-500 block">
            {t("doctorConsultations.scheduleDialog.managedProfile.maxConcurrent")}
          </span>
          <strong className="text-slate-800 font-medium">
            {t("doctorConsultations.scheduleDialog.managedProfile.sessionsCount", {
              count: currentProfile.maxActiveConsultations ?? 1,
            })}
          </strong>
        </div>
      </div>
    </div>
  )
}

function WeeklySlotRow({ slot }: { slot: DoctorAvailabilitySlot }) {
  const { t } = useTranslation("management")
  const day = DAYS_OF_WEEK.find((item) => item.value === slot.dayOfWeek)

  return (
    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <span className="font-medium text-slate-800">
        {day ? t(day.labelKey) : slot.dayOfWeek}
      </span>
      <div className="flex items-center gap-2 text-slate-600">
        <Clock className="size-3.5 text-slate-400" />
        <time dateTime={slot.start}>{slot.start}</time>
        <span aria-hidden="true" className="text-slate-400">–</span>
        <time dateTime={slot.end}>{slot.end}</time>
      </div>
    </div>
  )
}

function WeeklySchedule({ weekly }: { weekly: DoctorAvailabilitySlot[] }) {
  const { t } = useTranslation("management")

  return (
    <div className="flex flex-col gap-2 border-t border-slate-200 pt-3">
      <div>
        <span className="block text-xs font-semibold text-slate-700">
          {t("doctorConsultations.scheduleDialog.weeklySlots.title")}
        </span>
        <span className="text-[11px] text-slate-500">
          {t("doctorConsultations.scheduleDialog.weeklySlots.hint")}
        </span>
      </div>

      {weekly.length === 0 ? (
        <div className="text-center py-6 border border-dashed border-slate-200 rounded-lg text-xs text-slate-400">
          {t("doctorConsultations.scheduleDialog.weeklySlots.empty")}
        </div>
      ) : (
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
          {weekly.map((slot) => (
            <WeeklySlotRow key={`${slot.dayOfWeek}-${slot.start}-${slot.end}`} slot={slot} />
          ))}
        </div>
      )}
    </div>
  )
}

export function DoctorScheduleDialog({
  isOpen,
  onClose,
  currentProfile,
}: DoctorScheduleDialogProps) {
  const { t } = useTranslation("management")
  const weekly = currentProfile?.availability?.weekly ?? []
  const timezone = currentProfile?.timezone || t("doctorConsultations.scheduleDialog.notConfigured")

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary-600" />
            <DialogTitle>{t("doctorConsultations.scheduleDialog.title")}</DialogTitle>
          </div>
          <DialogDescription>
            {t("doctorConsultations.scheduleDialog.description")}
          </DialogDescription>
        </DialogHeader>

        <ManagedProfileSection currentProfile={currentProfile} />

        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <Globe className="size-4 text-slate-500" />
            <div className="flex flex-col gap-0.5 text-xs">
              <span className="font-semibold text-slate-700">
                {t("doctorConsultations.scheduleDialog.timezone")}
              </span>
              <strong className="font-medium text-slate-900">{timezone}</strong>
            </div>
          </div>

          <WeeklySchedule weekly={weekly} />

          <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} className="text-xs">
              {t("doctorConsultations.scheduleDialog.close")}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
