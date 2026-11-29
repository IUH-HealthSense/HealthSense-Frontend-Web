import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { FileText, Stethoscope, Clock, AlertCircle, CheckCircle2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { currentIntlLocale } from "@/lib/i18n"

import type { CareServiceAgreementResponse } from "@/types/consultation"
import { formatDate, parseSupportSchedule } from "./shared"

type AgreementI18nPrefix = "careAgreementDialog" | "renewalAgreementDialog"

interface ResolvedAgreementData {
  pkgName: string
  pkgCode: string
  priceAmount: number
  currency: string
  durationDays: number
  description: string
  termsPolicy: string
  supportPolicy: string
  supportSchedule: string | undefined
  supportTimezone: string
  doctorName: string
  doctorEmail: string | undefined
  doctorSpecialty: string | undefined
}

function resolveAgreementData(
  agreement: CareServiceAgreementResponse | null,
  packageFallback: string,
  doctorFallback: string
): ResolvedAgreementData {
  const pkg = agreement?.packageSnapshot
  const doc = agreement?.doctorSnapshot
  return {
    pkgName: agreement?.packageName || pkg?.name || packageFallback,
    pkgCode: agreement?.packageCode || pkg?.code || "",
    priceAmount: agreement?.priceAmount ?? pkg?.priceAmount ?? 0,
    currency: agreement?.currency || pkg?.currency || "VND",
    durationDays: agreement?.durationDays ?? pkg?.durationDays ?? 30,
    description: agreement?.serviceDescription || pkg?.description || "",
    termsPolicy:
      agreement?.termsPolicyReference ||
      pkg?.termsPolicyReference ||
      agreement?.limitations ||
      pkg?.limitations ||
      "",
    supportPolicy: agreement?.supportPolicy || pkg?.supportPolicy || "ASSIGNED_DOCTOR_SUPPORT_SCHEDULE",
    supportSchedule: agreement?.supportScheduleSnapshotJson || doc?.declaredSupportSchedule,
    supportTimezone: agreement?.supportTimezoneSnapshot || doc?.timezone || "Asia/Ho_Chi_Minh",
    doctorName: doc?.displayName || doctorFallback,
    doctorEmail: doc?.email,
    doctorSpecialty: doc?.specialty,
  }
}

function SupportScheduleBlock({
  supportSchedule,
  supportTimezone,
  prefix,
}: {
  supportSchedule?: string
  supportTimezone: string
  prefix: AgreementI18nPrefix
}) {
  const { t } = useTranslation("consultation")
  const scheduleList = parseSupportSchedule(supportSchedule)

  if (scheduleList && scheduleList.length > 0) {
    return (
      <div className="space-y-1.5 pt-2">
        <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-primary" />
          <span>{t(`${prefix}.doctorCard.supportHours`)}</span>
        </div>
        <div className="space-y-1 bg-muted/40 p-2.5 rounded-lg border border-border/50 text-xs">
          {scheduleList.map((item) => (
            <div
              key={item.day}
              className="flex items-center justify-between gap-2 py-0.5 border-b border-border/30 last:border-0"
            >
              <span className="font-medium text-foreground">{item.dayLabel}:</span>
              <span className="text-muted-foreground font-mono text-[11px]">{item.times.join(", ")}</span>
            </div>
          ))}
          {supportTimezone && (
            <div className="text-[10px] text-muted-foreground text-right pt-1 mt-0.5">
              {t(`${prefix}.doctorCard.timezone`, { timezone: supportTimezone })}
            </div>
          )}
        </div>
      </div>
    )
  }

  if (supportSchedule) {
    return (
      <div className="text-xs pt-1 bg-muted/30 p-2 rounded-md text-muted-foreground font-mono">
        {t(`${prefix}.doctorCard.supportHours`)} {supportSchedule} {supportTimezone ? `(${supportTimezone})` : ""}
      </div>
    )
  }

  return null
}

function AgreementDoctorCard({ data, prefix }: { data: ResolvedAgreementData; prefix: AgreementI18nPrefix }) {
  const { t } = useTranslation("consultation")
  return (
    <div className="p-4 border rounded-xl bg-card space-y-3 shadow-xs">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Stethoscope className="w-4 h-4 text-primary" />
        {t(`${prefix}.doctorCard.title`)}
      </div>
      <div className="space-y-1 text-sm">
        <div className="font-medium text-base text-foreground">{data.doctorName}</div>
        {data.doctorEmail && <div className="text-xs text-muted-foreground">{data.doctorEmail}</div>}
        {data.doctorSpecialty && (
          <div className="text-xs pt-1">
            <span className="text-muted-foreground">{t(`${prefix}.doctorCard.specialty`)}</span>{" "}
            <span className="font-medium text-foreground">{data.doctorSpecialty}</span>
          </div>
        )}
        <SupportScheduleBlock
          supportSchedule={data.supportSchedule}
          supportTimezone={data.supportTimezone}
          prefix={prefix}
        />
      </div>
    </div>
  )
}

function AgreementPackageCard({ data, prefix }: { data: ResolvedAgreementData; prefix: AgreementI18nPrefix }) {
  const { t } = useTranslation("consultation")
  const formattedPrice =
    data.priceAmount > 0
      ? data.priceAmount.toLocaleString(currentIntlLocale(), { style: "currency", currency: data.currency })
      : t(`${prefix}.packageCard.free`)

  return (
    <div className="p-4 border rounded-xl bg-card space-y-3 shadow-xs">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <FileText className="w-4 h-4 text-primary" />
        {t(`${prefix}.packageCard.title`)}
      </div>
      <div className="space-y-1 text-sm">
        <div className="font-medium text-base text-foreground">{data.pkgName}</div>
        {data.pkgCode && (
          <div className="text-xs text-muted-foreground">{t(`${prefix}.packageCard.code`, { code: data.pkgCode })}</div>
        )}
        <div className="pt-1 text-base font-bold text-primary">
          {formattedPrice}{" "}
          <span className="text-xs font-normal text-muted-foreground">
            {t(`${prefix}.packageCard.duration`, { count: data.durationDays })}
          </span>
        </div>
        {data.description && <p className="text-xs text-muted-foreground pt-1 line-clamp-2">{data.description}</p>}
      </div>
    </div>
  )
}

function AgreementTermsCard({
  agreement,
  data,
  prefix,
}: {
  agreement: CareServiceAgreementResponse
  data: ResolvedAgreementData
  prefix: AgreementI18nPrefix
}) {
  const { t } = useTranslation("consultation")
  const supportPolicyLabel =
    data.supportPolicy === "ASSIGNED_DOCTOR_SUPPORT_SCHEDULE"
      ? t(`${prefix}.terms.assignedDoctorSchedule`)
      : data.supportPolicy

  return (
    <div className="p-4 border rounded-xl bg-muted/20 space-y-3 text-xs text-muted-foreground">
      <div className="font-semibold text-sm text-foreground flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-primary" />
        {t(`${prefix}.terms.title`)}
      </div>

      {data.termsPolicy && (
        <div>
          <strong className="text-foreground">{t(`${prefix}.terms.termsReference`)}</strong> {data.termsPolicy}
        </div>
      )}

      {agreement.emergencyLimitation && (
        <div>
          <strong className="text-foreground">{t(`${prefix}.terms.emergencyLimitation`)}</strong>{" "}
          {agreement.emergencyLimitation}
        </div>
      )}

      {data.supportPolicy && (
        <div>
          <strong className="text-foreground">{t(`${prefix}.terms.supportPolicy`)}</strong> {supportPolicyLabel}
        </div>
      )}

      <div className="pt-2 border-t text-slate-500 leading-relaxed">{t(`${prefix}.terms.note`)}</div>
    </div>
  )
}

function AgreementBodyContent({
  loading,
  agreement,
  data,
  prefix,
}: {
  loading: boolean
  agreement: CareServiceAgreementResponse | null
  data: ResolvedAgreementData
  prefix: AgreementI18nPrefix
}) {
  const { t } = useTranslation("consultation")

  if (loading) {
    return (
      <div className="py-16 text-center text-muted-foreground flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <span>{t(`${prefix}.loading`)}</span>
      </div>
    )
  }

  if (!agreement) {
    return <div className="py-12 text-center text-muted-foreground">{t(`${prefix}.empty`)}</div>
  }

  return (
    <div className="space-y-6">
      {agreement.validUntil && (
        <div className="flex items-start gap-2.5 p-3.5 bg-warning-50 border border-warning-200 rounded-xl text-xs text-warning-900">
          <Clock className="w-4 h-4 text-warning-600 shrink-0 mt-0.5" />
          <div>
            <strong>{t(`${prefix}.validity.label`)}</strong> {t(`${prefix}.validity.validUntil`)}{" "}
            <span className="font-semibold">{formatDate(agreement.validUntil)}</span>
            {t(`${prefix}.validity.afterDeadline`)}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AgreementDoctorCard data={data} prefix={prefix} />
        <AgreementPackageCard data={data} prefix={prefix} />
      </div>

      <AgreementTermsCard agreement={agreement} data={data} prefix={prefix} />
    </div>
  )
}

export interface AgreementDialogViewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  headerIcon: ReactNode
  i18nPrefix: AgreementI18nPrefix
  checkboxId: string
  referenceId: string | number | null
  agreement: CareServiceAgreementResponse | null
  loading: boolean
  submitting: boolean
  acceptedTerms: boolean
  onAcceptedTermsChange: (checked: boolean) => void
  onAccept: () => void
}

export function AgreementDialogView({
  open,
  onOpenChange,
  headerIcon,
  i18nPrefix,
  checkboxId,
  referenceId,
  agreement,
  loading,
  submitting,
  acceptedTerms,
  onAcceptedTermsChange,
  onAccept,
}: AgreementDialogViewProps) {
  const { t } = useTranslation("consultation")
  const data = resolveAgreementData(
    agreement,
    t(`${i18nPrefix}.packageFallback`),
    t(`${i18nPrefix}.doctorFallback`)
  )

  const statusText =
    agreement?.status === "PENDING_ACCEPTANCE"
      ? t(`${i18nPrefix}.awaitingYourConfirmation`)
      : agreement?.status

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2 border-b bg-muted/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-full bg-primary/10 text-primary">{headerIcon}</div>
              <div>
                <DialogTitle className="text-xl font-bold">{t(`${i18nPrefix}.title`)}</DialogTitle>
                <DialogDescription>
                  {t(`${i18nPrefix}.subtitle`)} &bull; {t(`${i18nPrefix}.requestNumber`, { id: referenceId })}
                </DialogDescription>
              </div>
            </div>
            {statusText && (
              <Badge variant="outline" className="bg-warning-50 text-warning-800 border-warning-300 font-medium">
                {statusText}
              </Badge>
            )}
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 max-h-[60vh] p-6 space-y-6">
          <AgreementBodyContent loading={loading} agreement={agreement} data={data} prefix={i18nPrefix} />
        </ScrollArea>

        {agreement && (
          <div className="px-6 py-3.5 border-t bg-primary/5 border-primary/20 shrink-0">
            <div className="flex items-start space-x-3">
              <Checkbox
                id={checkboxId}
                checked={acceptedTerms}
                onCheckedChange={(checked) => onAcceptedTermsChange(!!checked)}
                disabled={submitting}
                className="mt-0.5 data-[state=checked]:bg-primary h-4 w-4 shrink-0"
              />
              <label
                htmlFor={checkboxId}
                className="text-xs sm:text-sm font-medium leading-tight sm:leading-relaxed text-foreground cursor-pointer select-none"
              >
                {t(`${i18nPrefix}.acceptTerms`)}
              </label>
            </div>
          </div>
        )}

        <DialogFooter className="p-4 border-t bg-muted/10 gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t(`${i18nPrefix}.close`)}
          </Button>
          <Button
            type="button"
            onClick={onAccept}
            disabled={!acceptedTerms || submitting || loading || !agreement}
            className="gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? t(`${i18nPrefix}.confirming`) : t(`${i18nPrefix}.confirmAndPay`)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
