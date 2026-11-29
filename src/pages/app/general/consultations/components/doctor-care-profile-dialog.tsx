import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import { Plus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { ScrollArea } from "@/components/ui/scroll-area"

import { consultationApi } from "@/services"
import type {
  DoctorCareProfilePayload,
  DoctorCareProfileResponse,
  DoctorAvailabilitySlot,
  DoctorSpecialty,
  DayOfWeek,
} from "@/types/consultation"

const DEFAULT_SLOT: DoctorAvailabilitySlot = {
  dayOfWeek: "MONDAY",
  start: "07:00",
  end: "11:00",
}

const WEEKDAYS: DayOfWeek[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]

function getDayLabel(day: string, t: TFunction<"consultation">): string {
  switch (day) {
    case "MONDAY":
      return t("days.monday")
    case "TUESDAY":
      return t("days.tuesday")
    case "WEDNESDAY":
      return t("days.wednesday")
    case "THURSDAY":
      return t("days.thursday")
    case "FRIDAY":
      return t("days.friday")
    case "SATURDAY":
      return t("days.saturday")
    case "SUNDAY":
      return t("days.sunday")
    default:
      return day
  }
}

function createEmptyProfile(): DoctorCareProfilePayload {
  return {
    specialty: "GENERAL_PRACTICE",
    acceptsOneOnOneCare: false,
    maxActiveConsultations: 1,
    timezone: "Asia/Ho_Chi_Minh",
    availability: { weekly: [] },
  }
}

function parseProfileResponse(data: DoctorCareProfileResponse): DoctorCareProfilePayload {
  let parsedAvailability = data.availability ?? undefined
  if (!parsedAvailability && data.availabilityJson) {
    try {
      parsedAvailability = JSON.parse(data.availabilityJson)
    } catch {
      // Ignore parse error
    }
  }
  return {
    specialty: (data.specialty as DoctorSpecialty | null | undefined) || "GENERAL_PRACTICE",
    acceptsOneOnOneCare: data.acceptsOneOnOneCare,
    maxActiveConsultations: data.maxActiveConsultations || 1,
    timezone: data.timezone || "Asia/Ho_Chi_Minh",
    availability: parsedAvailability || { weekly: [] },
  }
}

function validateDoctorProfile(profile: DoctorCareProfilePayload, t: TFunction<"consultation">): string | null {
  if (profile.acceptsOneOnOneCare) {
    if (!profile.specialty) return t("careProfileDialog.validation.specialtyRequired")
    if (profile.availability.weekly.length === 0) return t("careProfileDialog.validation.slotRequired")
  }
  if (profile.maxActiveConsultations <= 0) return t("careProfileDialog.validation.maxConsultationsPositive")
  if (!profile.timezone?.trim()) return t("careProfileDialog.validation.timezoneRequired")

  for (let i = 0; i < profile.availability.weekly.length; i++) {
    const row = profile.availability.weekly[i]
    if (!row.dayOfWeek || !row.start || !row.end) {
      return t("careProfileDialog.validation.rowMissingFields", { row: i + 1 })
    }
    if (row.start >= row.end) {
      return t("careProfileDialog.validation.rowStartBeforeEnd", { row: i + 1 })
    }
  }

  for (const day of WEEKDAYS) {
    const daySlots = profile.availability.weekly
      .filter((s) => s.dayOfWeek === day)
      .sort((a, b) => a.start.localeCompare(b.start))
    for (let i = 0; i < daySlots.length - 1; i++) {
      if (daySlots[i].end > daySlots[i + 1].start) {
        return t("careProfileDialog.validation.overlap", { day: getDayLabel(day, t) })
      }
    }
  }

  return null
}

function WeeklyScheduleSection({
  weekly,
  onAdd,
  onUpdate,
  onRemove,
}: {
  weekly: DoctorAvailabilitySlot[]
  onAdd: () => void
  onUpdate: (index: number, field: keyof DoctorAvailabilitySlot, value: string) => void
  onRemove: (index: number) => void
}) {
  const { t } = useTranslation("consultation")

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Label>{t("careProfileDialog.weeklyScheduleLabel")}</Label>
        <Button variant="outline" size="sm" onClick={onAdd} className="h-7 text-xs">
          <Plus className="w-3 h-3 mr-1" /> {t("careProfileDialog.addSlot")}
        </Button>
      </div>

      {weekly.length === 0 ? (
        <div className="text-center p-6 border rounded-lg border-dashed text-sm text-muted-foreground">
          {t("careProfileDialog.noSlots")}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {weekly.map((row, index) => (
            <div key={`${row.dayOfWeek}-${row.start}-${row.end}`} className="flex items-center gap-2">
              <Select value={row.dayOfWeek} onValueChange={(v: DayOfWeek) => onUpdate(index, "dayOfWeek", v)}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAYS.map((day) => (
                    <SelectItem key={day} value={day}>
                      {getDayLabel(day, t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Input
                type="time"
                value={row.start}
                onChange={(e) => onUpdate(index, "start", e.target.value)}
                className="flex-1"
              />
              <span className="text-muted-foreground">-</span>
              <Input
                type="time"
                value={row.end}
                onChange={(e) => onUpdate(index, "end", e.target.value)}
                className="flex-1"
              />

              <Button
                variant="ghost"
                size="icon"
                aria-label="Remove slot"
                onClick={() => onRemove(index)}
                className="text-danger-500 hover:text-danger-600 hover:bg-danger-50 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function DoctorCareProfileForm({
  profile,
  onPatch,
  onAddSlot,
  onUpdateSlot,
  onRemoveSlot,
}: {
  profile: DoctorCareProfilePayload
  onPatch: (patch: Partial<DoctorCareProfilePayload>) => void
  onAddSlot: () => void
  onUpdateSlot: (index: number, field: keyof DoctorAvailabilitySlot, value: string) => void
  onRemoveSlot: (index: number) => void
}) {
  const { t } = useTranslation("consultation")

  return (
    <ScrollArea className="max-h-[60vh]">
      <div className="flex flex-col gap-6 py-4 pr-4">
        <div className="flex items-center justify-between p-3 border rounded-lg bg-muted/20">
          <Label className="flex flex-col gap-1 cursor-pointer">
            <span className="font-semibold text-base">{t("careProfileDialog.acceptsOneOnOneCare")}</span>
            <span className="font-normal text-xs text-muted-foreground">{t("careProfileDialog.acceptsOneOnOneCareHint")}</span>
          </Label>
          <Switch
            checked={profile.acceptsOneOnOneCare}
            onCheckedChange={(c) => onPatch({ acceptsOneOnOneCare: c })}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label>{t("careProfileDialog.specialtyLabel")}</Label>
            <Select value={profile.specialty} onValueChange={(v: DoctorSpecialty) => onPatch({ specialty: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="GENERAL_PRACTICE">{t("careProfileDialog.specialties.generalPractice")}</SelectItem>
                <SelectItem value="CARDIOLOGY">{t("careProfileDialog.specialties.cardiology")}</SelectItem>
                <SelectItem value="INTERNAL_MEDICINE">{t("careProfileDialog.specialties.internalMedicine")}</SelectItem>
                <SelectItem value="OTHER">{t("careProfileDialog.specialties.other")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label>{t("careProfileDialog.maxConsultationsLabel")}</Label>
            <Input
              type="number"
              min={1}
              value={profile.maxActiveConsultations}
              onChange={(e) => onPatch({ maxActiveConsultations: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label>{t("careProfileDialog.timezoneLabel")}</Label>
          <Input
            value={profile.timezone}
            onChange={(e) => onPatch({ timezone: e.target.value })}
            placeholder={t("careProfileDialog.timezonePlaceholder")}
          />
        </div>

        <WeeklyScheduleSection
          weekly={profile.availability.weekly}
          onAdd={onAddSlot}
          onUpdate={onUpdateSlot}
          onRemove={onRemoveSlot}
        />
      </div>
    </ScrollArea>
  )
}

export function DoctorCareProfileDialog({
  doctorId,
  open,
  onOpenChange,
  onSuccess,
}: {
  doctorId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}) {
  const { t } = useTranslation("consultation")
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [profile, setProfile] = useState<DoctorCareProfilePayload | null>(null)
  const [prevOpenKey, setPrevOpenKey] = useState(`${open}-${doctorId ?? ""}`)

  const currentOpenKey = `${open}-${doctorId ?? ""}`
  if (currentOpenKey !== prevOpenKey) {
    setPrevOpenKey(currentOpenKey)
    if (!open || !doctorId) {
      setProfile(null)
    }
  }

  useEffect(() => {
    if (!open || !doctorId) return
    let cancelled = false
    setLoading(true)
    consultationApi
      .getDoctorCareProfile(doctorId)
      .then((res) => {
        if (!cancelled) setProfile(parseProfileResponse(res.data))
      })
      .catch((err) => {
        if (cancelled) return
        const code = err?.response?.data?.code
        if (code === 4013) {
          setProfile(createEmptyProfile())
          return
        }
        const titleKey = code === 4007 ? "careProfileDialog.toast.invalidAccountTitle" : "careProfileDialog.toast.errorTitle"
        const descKey = code === 4007 ? "careProfileDialog.toast.invalidAccountDescription" : "careProfileDialog.toast.loadError"
        toast({
          variant: "destructive",
          title: t(titleKey),
          description: err?.response?.data?.message || t(descKey),
        })
        onOpenChange(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, doctorId, onOpenChange, toast, t])

  const patchProfile = (patch: Partial<DoctorCareProfilePayload>) => {
    setProfile((p) => (p ? { ...p, ...patch } : null))
  }

  const addRow = () => {
    setProfile((p) => (p ? { ...p, availability: { weekly: [...p.availability.weekly, { ...DEFAULT_SLOT }] } } : null))
  }

  const removeRow = (index: number) => {
    setProfile((p) =>
      p ? { ...p, availability: { weekly: p.availability.weekly.filter((_, i) => i !== index) } } : null
    )
  }

  const updateRow = (index: number, field: keyof DoctorAvailabilitySlot, value: string) => {
    setProfile((p) => {
      if (!p) return null
      const weekly = p.availability.weekly.map((slot, i) => (i === index ? { ...slot, [field]: value } : slot))
      return { ...p, availability: { weekly } }
    })
  }

  const handleSubmit = async () => {
    if (!doctorId || !profile) return
    const validationError = validateDoctorProfile(profile, t)
    if (validationError) {
      toast({ variant: "destructive", description: validationError })
      return
    }

    try {
      setLoading(true)
      await consultationApi.updateDoctorCareProfile(doctorId, profile)
      toast({
        title: t("careProfileDialog.toast.successTitle"),
        description: t("careProfileDialog.toast.successDescription"),
      })
      onSuccess?.()
      onOpenChange(false)
    } catch (error: unknown) {
      const apiErr = error as { response?: { data?: { message?: string } } }
      toast({
        variant: "destructive",
        title: t("careProfileDialog.toast.errorTitle"),
        description: apiErr.response?.data?.message || t("careProfileDialog.toast.updateError"),
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("careProfileDialog.title")}</DialogTitle>
          <DialogDescription>{t("careProfileDialog.description")}</DialogDescription>
        </DialogHeader>

        {loading && !profile ? (
          <div className="p-4 text-center text-sm text-muted-foreground">{t("careProfileDialog.loading")}</div>
        ) : profile ? (
          <DoctorCareProfileForm
            profile={profile}
            onPatch={patchProfile}
            onAddSlot={addRow}
            onUpdateSlot={updateRow}
            onRemoveSlot={removeRow}
          />
        ) : (
          <div className="p-4 text-center text-sm text-muted-foreground">{t("careProfileDialog.notFound")}</div>
        )}

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("careProfileDialog.cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={loading || !profile}>
            {t("careProfileDialog.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
