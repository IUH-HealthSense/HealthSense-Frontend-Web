import { useTranslation } from "react-i18next"
import { Badge } from "@/components/ui/badge"

interface BadgeSpec {
  variant?: "default" | "secondary" | "destructive" | "outline"
  className: string
  labelKey: string
}

const SESSION_STATUS_SPECS: Record<string, BadgeSpec> = {
  ACTIVE: {
    className: "bg-success-500 hover:bg-success-600 text-white font-bold",
    labelKey: "userDetail.sessionStatus.active",
  },
  COMPLETED: {
    className: "bg-primary-600 hover:bg-primary-700 text-white font-bold",
    labelKey: "userDetail.sessionStatus.completed",
  },
  CLOSED: {
    variant: "secondary",
    className: "font-bold text-slate-700",
    labelKey: "userDetail.sessionStatus.closed",
  },
  SCHEDULED: {
    variant: "outline",
    className: "text-warning-600 border-warning-500 bg-warning-50 font-bold",
    labelKey: "userDetail.sessionStatus.scheduled",
  },
  EXTENSION_PENDING: {
    className: "bg-primary-600 hover:bg-primary-700 text-white font-bold",
    labelKey: "userDetail.sessionStatus.extensionPending",
  },
  CANCELLED: {
    variant: "destructive",
    className: "font-bold",
    labelKey: "userDetail.sessionStatus.cancelled",
  },
}

export function ConsultationSessionStatusBadge({ status }: { status?: string }) {
  const { t } = useTranslation("management")
  const spec = status ? SESSION_STATUS_SPECS[status] : undefined

  if (!spec) {
    return (
      <Badge variant="outline" className="font-bold">
        {status || "—"}
      </Badge>
    )
  }

  return (
    <Badge variant={spec.variant} className={spec.className}>
      {t(spec.labelKey)}
    </Badge>
  )
}
