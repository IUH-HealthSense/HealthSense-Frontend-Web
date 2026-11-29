import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useTranslation } from "react-i18next"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Button } from "@/components/ui/button"
import {
  AlertTriangle,
  Clock,
  FileText,
  Info,
  MessageSquare,
  Package,
  ShieldAlert,
  Stethoscope,
  User,
} from "lucide-react"
import type { ConsultationSessionResponse } from "@/types/consultation"
import { formatRecordDate, formatVND } from "@/lib/formatters"
import { ConsultationSessionStatusBadge } from "./consultation-session-badges"

interface ConsultationSessionDetailDialogProps {
  session: ConsultationSessionResponse | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

const DIALOG_SUMMARY_CLOSURE_SPECS: Record<string, { className: string; labelKey: string }> = {
  FINALIZED: {
    className: "bg-success-100 text-success-800 border-success-300",
    labelKey: "userDetail.sessionDialog.summaryStatus.finalized",
  },
  ESCALATED: {
    className: "bg-danger-100 text-danger-800 border-danger-300",
    labelKey: "userDetail.sessionDialog.summaryStatus.escalated",
  },
  PENDING: {
    className: "bg-warning-100 text-warning-800 border-warning-300",
    labelKey: "userDetail.sessionDialog.summaryStatus.pending",
  },
  IN_PROGRESS: {
    className: "bg-primary-100 text-primary-800 border-primary-300",
    labelKey: "userDetail.sessionDialog.summaryStatus.inProgress",
  },
}

function SummaryClosureBadge({ status }: { status?: string | null }) {
  const { t } = useTranslation("management")
  const spec = status ? DIALOG_SUMMARY_CLOSURE_SPECS[status] : undefined

  if (!spec) {
    return (
      <Badge variant="outline">
        {status || t("userDetail.sessionDialog.summaryStatus.none")}
      </Badge>
    )
  }

  return <Badge className={spec.className}>{t(spec.labelKey)}</Badge>
}

function formatPackageCodeText(session: ConsultationSessionResponse): string {
  const base = session.packageId ? `#${session.packageId}` : "—"
  return session.packageVersion ? `${base} (v${session.packageVersion})` : base
}

function buildMilestoneItems(session: ConsultationSessionResponse) {
  return [
    { key: "startedAt", labelKey: "userDetail.sessionDialog.startedAt", value: session.startedAt },
    { key: "activatedAt", labelKey: "userDetail.sessionDialog.activatedAt", value: session.activatedAt },
    { key: "endsAt", labelKey: "userDetail.sessionDialog.endsAt", value: session.endsAt },
    { key: "supportEndsAt", labelKey: "userDetail.sessionDialog.supportEndsAt", value: session.supportEndsAt },
    { key: "completedAt", labelKey: "userDetail.sessionDialog.completedAt", value: session.completedAt },
    { key: "closedAt", labelKey: "userDetail.sessionDialog.closedAt", value: session.closedAt },
  ]
}

function SessionDialogHeader({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")

  return (
    <DialogHeader className="p-6 bg-slate-50/90 border-b border-slate-100 flex flex-row items-center justify-between text-left space-y-0">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-mono font-bold text-slate-500">
            {t("userDetail.sessionDialog.sessionCode", { id: session.id })}
          </span>
          <ConsultationSessionStatusBadge status={session.status} />
          {session.exceptionalOverride && (
            <Badge variant="outline" className="bg-warning-50 text-warning-700 border-warning-300 font-bold">
              {t("userDetail.sessionDialog.exceptionalOverride")}
            </Badge>
          )}
          {session.operationalReviewRequired && (
            <Badge variant="destructive" className="font-bold flex items-center gap-1">
              <ShieldAlert className="w-3 h-3" /> {t("userDetail.sessionDialog.operationalReviewRequired")}
            </Badge>
          )}
        </div>
        <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
          {t("userDetail.sessionDialog.title")}
        </DialogTitle>
        <DialogDescription className="text-xs text-slate-500 mt-0.5">
          {t("userDetail.sessionDialog.createdAt", {
            date: formatRecordDate(session.createdAt || session.startedAt),
          })}
        </DialogDescription>
      </div>
    </DialogHeader>
  )
}

function SessionParticipantsSection({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")
  const doctorFallback = session.doctorId
    ? t("userDetail.common.doctorFallback", { id: session.doctorId })
    : t("userDetail.common.unassigned")

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-2">
        <div className="flex items-center gap-2 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
          <User className="w-4 h-4 text-primary-600" />
          <span>{t("userDetail.sessionDialog.member")}</span>
        </div>
        <div className="font-extrabold text-sm text-slate-900">
          {session.memberDisplayName || t("userDetail.common.memberFallback", { id: session.memberId })}
        </div>
        <div className="font-mono text-slate-500 text-[11px]">
          {t("userDetail.sessionDialog.idLabel", { id: `#${session.memberId}` })}
        </div>
      </div>

      <div className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-2">
        <div className="flex items-center gap-2 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
          <Stethoscope className="w-4 h-4 text-success-600" />
          <span>{t("userDetail.sessionDialog.doctor")}</span>
        </div>
        <div className="font-extrabold text-sm text-slate-900">
          {session.doctorDisplayName || doctorFallback}
        </div>
        <div className="font-mono text-slate-500 text-[11px]">
          {t("userDetail.sessionDialog.idLabel", { id: session.doctorId ? `#${session.doctorId}` : "—" })}
        </div>
      </div>
    </div>
  )
}

function SessionPackageSection({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")
  const priceText =
    session.packagePriceSnapshot != null ? formatVND(session.packagePriceSnapshot) : "—"
  const durationText = session.packageDurationDaysSnapshot
    ? t("userDetail.sessionDialog.durationDays", { count: session.packageDurationDaysSnapshot })
    : ""

  return (
    <div className="p-4 rounded-2xl border border-slate-200/80 bg-white space-y-3">
      <h4 className="font-black text-slate-700 text-xs flex items-center gap-2">
        <Package className="w-4 h-4 text-primary-600" />
        <span>{t("userDetail.sessionDialog.typeAndPackage")}</span>
      </h4>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-medium">
        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <span className="text-slate-400 text-[11px] block">{t("userDetail.sessionDialog.flow")}</span>
          <span className="font-bold text-slate-800">{session.flowType || "STANDARD"}</span>
        </div>
        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <span className="text-slate-400 text-[11px] block">{t("userDetail.sessionDialog.source")}</span>
          <span className="font-bold text-slate-800">{session.sourceType || "REGULAR"}</span>
        </div>
        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <span className="text-slate-400 text-[11px] block">{t("userDetail.sessionDialog.packageCode")}</span>
          <span className="font-bold text-slate-800">{formatPackageCodeText(session)}</span>
        </div>
        <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <span className="text-slate-400 text-[11px] block">{t("userDetail.sessionDialog.priceAndDuration")}</span>
          <span className="font-bold text-success-700">
            {priceText}
            {durationText}
          </span>
        </div>
      </div>
    </div>
  )
}

function SessionMilestonesSection({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")
  const items = buildMilestoneItems(session)

  return (
    <div className="p-4 rounded-2xl border border-slate-200/80 bg-white space-y-3">
      <h4 className="font-black text-slate-700 text-xs flex items-center gap-2">
        <Clock className="w-4 h-4 text-primary-600" />
        <span>{t("userDetail.sessionDialog.milestones")}</span>
      </h4>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-medium">
        {items.map((item) => (
          <div key={item.key} className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
            <span className="text-slate-400 text-[11px] block">{t(item.labelKey)}</span>
            <span className="font-bold text-slate-800">{formatRecordDate(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function SessionReasonsSection({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")
  if (!session.completionReason && !session.closeReason && !session.terminationReason) {
    return null
  }

  return (
    <div className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 space-y-2">
      <h4 className="font-black text-slate-700 text-xs flex items-center gap-2">
        <Info className="w-4 h-4 text-warning-600" />
        <span>{t("userDetail.sessionDialog.reasonsTitle")}</span>
      </h4>
      <div className="space-y-1.5 font-medium">
        {session.completionReason && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">{t("userDetail.sessionDialog.completionReason")}</span>
            <span className="font-bold text-slate-800">{session.completionReason}</span>
          </div>
        )}
        {session.closeReason && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">{t("userDetail.sessionDialog.closeReason")}</span>
            <span className="font-bold text-slate-800">{session.closeReason}</span>
          </div>
        )}
        {session.terminationReason && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-danger-500 font-bold">{t("userDetail.sessionDialog.terminationReason")}</span>
            <span className="font-bold text-danger-700">{session.terminationReason}</span>
          </div>
        )}
      </div>
    </div>
  )
}

function SessionSummarySection({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")

  return (
    <div className="p-4 rounded-2xl border border-slate-200/80 bg-white space-y-3">
      <h4 className="font-black text-slate-700 text-xs flex items-center gap-2">
        <FileText className="w-4 h-4 text-primary-600" />
        <span>{t("userDetail.sessionDialog.summaryTitle")}</span>
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-medium">
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between">
          <span className="text-slate-500">{t("userDetail.sessionDialog.summaryStatusLabel")}</span>
          <SummaryClosureBadge status={session.summaryClosureStatus} />
        </div>
        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between">
          <span className="text-slate-500">{t("userDetail.sessionDialog.summaryDueAt")}</span>
          <span className="font-bold text-slate-800">{formatRecordDate(session.summaryDueAt)}</span>
        </div>
        {session.summaryEscalatedAt && (
          <div className="sm:col-span-2 bg-danger-50/70 p-3 rounded-xl border border-danger-200 text-danger-900 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-danger-600" />
                {t("userDetail.sessionDialog.summaryEscalatedAt")}
              </span>
              <span className="font-bold">{formatRecordDate(session.summaryEscalatedAt)}</span>
            </div>
            {session.summaryEscalationReason && (
              <p className="text-[11px] text-danger-700">
                {t("userDetail.sessionDialog.reason", { reason: session.summaryEscalationReason })}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function SessionAdminWarningSection({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")
  if (!session.exceptionalOverride && !session.operationalReviewRequired) {
    return null
  }

  return (
    <div className="p-4 rounded-2xl border border-warning-200 bg-warning-50/50 space-y-3">
      <h4 className="font-black text-warning-900 text-xs flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-warning-600" />
        <span>{t("userDetail.sessionDialog.adminWarningTitle")}</span>
      </h4>
      <div className="space-y-2 font-medium">
        {session.exceptionalOverride && (
          <div className="text-xs text-warning-800 space-y-1">
            <div className="font-bold">
              {t("userDetail.sessionDialog.overriddenByAdmin", { id: session.createdByAdminId || "—" })}
            </div>
            {session.overrideReason && (
              <p>{t("userDetail.sessionDialog.reason", { reason: session.overrideReason })}</p>
            )}
            {session.overrideServiceScope && (
              <p>{t("userDetail.sessionDialog.scope", { scope: session.overrideServiceScope })}</p>
            )}
          </div>
        )}
        {session.operationalReviewRequired && (
          <div className="pt-2 border-t border-warning-200 text-xs text-danger-700">
            <span className="font-bold">{t("userDetail.sessionDialog.operationalReviewLabel")}</span>
            <span>
              {session.operationalReviewReason || t("userDetail.sessionDialog.operationalReviewDefault")}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

function SessionLinksSection({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")

  return (
    <div className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 space-y-3">
      <h4 className="font-black text-slate-700 text-xs flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-success-600" />
        <span>{t("userDetail.sessionDialog.linksTitle")}</span>
      </h4>
      <div className="grid grid-cols-2 gap-3 font-medium">
        <div>
          <span className="text-slate-400 text-[11px] block">{t("userDetail.sessionDialog.linkedRecord")}</span>
          <span className="font-bold text-slate-800">
            {session.healthRecordId
              ? `#${session.healthRecordId}`
              : t("userDetail.sessionDialog.noLinkedRecord")}
          </span>
        </div>
        <div>
          <span className="text-slate-400 text-[11px] block">{t("userDetail.sessionDialog.requestId")}</span>
          <span className="font-bold text-slate-800">
            {session.requestId ? `#${session.requestId}` : "—"}
          </span>
        </div>
      </div>
      {session.lastMessagePreview && (
        <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs">
          <div className="text-[11px] text-slate-400 mb-1 flex items-center justify-between">
            <span>{t("userDetail.sessionDialog.lastMessage")}</span>
            <span>{formatRecordDate(session.lastMessageAt)}</span>
          </div>
          <p className="text-slate-800 font-medium italic">"{session.lastMessagePreview}"</p>
        </div>
      )}
    </div>
  )
}

export function ConsultationSessionDetailDialog({
  session,
  open,
  onOpenChange,
}: ConsultationSessionDetailDialogProps) {
  const { t } = useTranslation("management")
  if (!session) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl shadow-2xl border border-slate-200">
        <SessionDialogHeader session={session} />

        <ScrollArea className="flex-1 p-6 space-y-6">
          <div className="space-y-6 text-xs">
            <SessionParticipantsSection session={session} />
            <SessionPackageSection session={session} />
            <SessionMilestonesSection session={session} />
            <SessionReasonsSection session={session} />
            <SessionSummarySection session={session} />
            <SessionAdminWarningSection session={session} />
            <SessionLinksSection session={session} />
          </div>
        </ScrollArea>

        <div className="p-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-xl border-slate-200 font-bold text-slate-600 text-xs px-5 hover:bg-white cursor-pointer"
          >
            {t("userDetail.sessionDialog.closeWindow")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
