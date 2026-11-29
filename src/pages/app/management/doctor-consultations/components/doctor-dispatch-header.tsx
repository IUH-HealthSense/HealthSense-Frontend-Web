import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  Clock,
  PauseCircle,
  PlayCircle,
  Power,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Calendar,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import type { DoctorDispatchStatusResponse } from "@/types/consultation"

interface DoctorDispatchHeaderProps {
  dispatchStatus: DoctorDispatchStatusResponse | null
  loading: boolean
  actionLoading: boolean
  hasProfile: boolean
  profileLoading: boolean
  onToggleStatus: (newStatus: "AVAILABLE" | "UNAVAILABLE") => Promise<void>
  onToggleStopAfterCurrentSession: (stop: boolean) => Promise<void>
  onRetryProfile?: () => void
  onOpenScheduleDialog?: () => void
}

type DispatchBadgeMode = "busy" | "available" | "distributing" | "unavailable" | "none"

interface DispatchPresentation {
  isBusy: boolean
  isAvailable: boolean
  stopAfterCurrentSession: boolean
  badgeMode: DispatchBadgeMode
  iconBoxClass: string
  hintKey: string
  actionLabelKey: string
  highlightStart: boolean
}

function resolveDispatchPresentation(
  dispatchStatus: DoctorDispatchStatusResponse | null,
  hasProfile: boolean
): DispatchPresentation {
  const status = dispatchStatus?.dispatchStatus
  const isBusy = status === "BUSY"
  const isAvailable = status === "AVAILABLE"
  const isUnavailable = status === "UNAVAILABLE"
  const effectivelyDispatchable = dispatchStatus?.effectivelyDispatchable ?? false
  const stopAfterCurrentSession = dispatchStatus?.stopAfterCurrentSession ?? false

  let badgeMode: DispatchBadgeMode = "none"
  if (isBusy) badgeMode = "busy"
  else if (isAvailable && effectivelyDispatchable) badgeMode = "available"
  else if (isAvailable) badgeMode = "distributing"
  else if (isUnavailable) badgeMode = "unavailable"

  let iconBoxClass = "bg-muted border-border text-muted-foreground"
  if (isBusy) iconBoxClass = "bg-warning-500/10 border-warning-300 text-warning-600"
  else if (isAvailable) iconBoxClass = "bg-success-500/10 border-success-300 text-success-600"

  let hintKey = "doctorConsultations.dispatchHeader.hints.unavailable"
  if (!hasProfile) hintKey = "doctorConsultations.dispatchHeader.hints.noProfile"
  else if (isBusy) hintKey = "doctorConsultations.dispatchHeader.hints.busy"
  else if (isAvailable && effectivelyDispatchable) {
    hintKey = "doctorConsultations.dispatchHeader.hints.available"
  } else if (isAvailable) {
    hintKey = "doctorConsultations.dispatchHeader.hints.pendingOffer"
  }

  let actionLabelKey = "doctorConsultations.dispatchHeader.actions.start"
  if (isBusy) actionLabelKey = "doctorConsultations.dispatchHeader.actions.inSession"
  else if (isAvailable) actionLabelKey = "doctorConsultations.dispatchHeader.actions.pause"

  return {
    isBusy,
    isAvailable,
    stopAfterCurrentSession,
    badgeMode,
    iconBoxClass,
    hintKey,
    actionLabelKey,
    highlightStart: !isAvailable && !isBusy && hasProfile,
  }
}

function MissingProfileBanner({
  profileLoading,
  onRetryProfile,
}: {
  profileLoading: boolean
  onRetryProfile?: () => void
}) {
  const { t } = useTranslation("management")

  return (
    <div className="p-3.5 bg-warning-500/10 border border-warning-300 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-warning-800 text-xs">
      <div className="flex items-start sm:items-center gap-2.5">
        <AlertCircle className="w-5 h-5 shrink-0 text-warning-600 mt-0.5 sm:mt-0" />
        <span>
          <strong>{t("doctorConsultations.dispatchHeader.missingProfile.title")}</strong>{" "}
          {t("doctorConsultations.dispatchHeader.missingProfile.description")}
        </span>
      </div>
      {onRetryProfile && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetryProfile}
          disabled={profileLoading}
          className="h-7 text-xs border-warning-300 hover:bg-warning-100 text-warning-900 shrink-0 font-medium cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1 ${profileLoading ? "animate-spin" : ""}`} />
          <span>{t("doctorConsultations.dispatchHeader.missingProfile.retry")}</span>
        </Button>
      )}
    </div>
  )
}

function DispatchStatusIcon({ isBusy, isAvailable }: { isBusy: boolean; isAvailable: boolean }) {
  if (isBusy) return <Clock className="h-6 w-6 animate-pulse" />
  if (isAvailable) return <PlayCircle className="h-6 w-6" />
  return <PauseCircle className="h-6 w-6" />
}

function DispatchStatusBadge({ mode }: { mode: DispatchBadgeMode }) {
  const { t } = useTranslation("management")

  if (mode === "busy") {
    return (
      <Badge className="bg-warning-500 hover:bg-warning-600 text-white font-medium border-none shadow-sm">
        {t("doctorConsultations.dispatchHeader.badges.busy")}
      </Badge>
    )
  }
  if (mode === "available") {
    return (
      <Badge className="bg-success-600 hover:bg-success-700 text-white font-medium border-none shadow-sm flex items-center gap-1">
        <Sparkles className="w-3 h-3" />
        {t("doctorConsultations.dispatchHeader.badges.available")}
      </Badge>
    )
  }
  if (mode === "distributing") {
    return (
      <Badge variant="outline" className="border-warning-300 bg-warning-50 text-warning-800 font-medium">
        {t("doctorConsultations.dispatchHeader.badges.distributing")}
      </Badge>
    )
  }
  if (mode === "unavailable") {
    return (
      <Badge variant="secondary" className="bg-muted text-muted-foreground font-medium">
        {t("doctorConsultations.dispatchHeader.badges.unavailable")}
      </Badge>
    )
  }
  return null
}

function DispatchActionControls({
  presentation,
  hasProfile,
  loading,
  actionLoading,
  prefLoading,
  onPrefChange,
  onStatusChange,
  onOpenScheduleDialog,
}: {
  presentation: DispatchPresentation
  hasProfile: boolean
  loading: boolean
  actionLoading: boolean
  prefLoading: boolean
  onPrefChange: (checked: boolean) => void
  onStatusChange: () => void
  onOpenScheduleDialog?: () => void
}) {
  const { t } = useTranslation("management")
  const isSwitchDisabled = !hasProfile || prefLoading || actionLoading || loading
  const isStatusDisabled = !hasProfile || presentation.isBusy || actionLoading || loading

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border">
      {onOpenScheduleDialog && (
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenScheduleDialog}
          className="text-xs font-medium shadow-xs border-border hover:bg-muted cursor-pointer"
        >
          <Calendar className="mr-1.5 h-3.5 w-3.5 text-primary-600" />
          <span>{t("doctorConsultations.dispatchHeader.workSchedule")}</span>
        </Button>
      )}

      <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-background shadow-xs text-xs">
        <Switch
          id="stop-after"
          checked={presentation.stopAfterCurrentSession}
          onCheckedChange={onPrefChange}
          disabled={isSwitchDisabled}
        />
        <label htmlFor="stop-after" className="cursor-pointer text-muted-foreground font-medium select-none">
          {t("doctorConsultations.dispatchHeader.stopAfterSession")}
        </label>
      </div>

      <Button
        variant={presentation.isAvailable ? "outline" : "default"}
        size="sm"
        onClick={onStatusChange}
        disabled={isStatusDisabled}
        className={`font-medium shadow-xs cursor-pointer ${
          presentation.highlightStart ? "bg-success-600 hover:bg-success-700 text-white" : ""
        }`}
      >
        <Power className="mr-1.5 h-4 w-4" />
        {t(presentation.actionLabelKey)}
      </Button>
    </div>
  )
}

export function DoctorDispatchHeader({
  dispatchStatus,
  loading,
  actionLoading,
  hasProfile,
  profileLoading,
  onToggleStatus,
  onToggleStopAfterCurrentSession,
  onRetryProfile,
  onOpenScheduleDialog,
}: DoctorDispatchHeaderProps) {
  const { t } = useTranslation("management")
  const [prefLoading, setPrefLoading] = useState(false)
  const presentation = resolveDispatchPresentation(dispatchStatus, hasProfile)

  const handleStatusChange = async () => {
    if (presentation.isBusy || actionLoading) return
    await onToggleStatus(presentation.isAvailable ? "UNAVAILABLE" : "AVAILABLE")
  }

  const handlePrefChange = async (checked: boolean) => {
    try {
      setPrefLoading(true)
      await onToggleStopAfterCurrentSession(checked)
    } finally {
      setPrefLoading(false)
    }
  }

  return (
    <Card className="border-border bg-gradient-to-r from-card via-card to-muted/30 shadow-sm">
      <CardContent className="p-4 sm:p-5 flex flex-col gap-4">
        {!hasProfile && !profileLoading && (
          <MissingProfileBanner profileLoading={profileLoading} onRetryProfile={onRetryProfile} />
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${presentation.iconBoxClass}`}
            >
              <DispatchStatusIcon
                isBusy={presentation.isBusy}
                isAvailable={presentation.isAvailable}
              />
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-foreground">
                  {t("doctorConsultations.dispatchHeader.title")}
                </h2>
                <DispatchStatusBadge mode={presentation.badgeMode} />
              </div>

              <p className="text-xs sm:text-sm text-muted-foreground">
                {t(presentation.hintKey)}
              </p>
            </div>
          </div>

          <DispatchActionControls
            presentation={presentation}
            hasProfile={hasProfile}
            loading={loading}
            actionLoading={actionLoading}
            prefLoading={prefLoading}
            onPrefChange={handlePrefChange}
            onStatusChange={handleStatusChange}
            onOpenScheduleDialog={onOpenScheduleDialog}
          />
        </div>
      </CardContent>
    </Card>
  )
}
