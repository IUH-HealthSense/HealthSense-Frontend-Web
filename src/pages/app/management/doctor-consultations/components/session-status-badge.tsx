import { Badge } from "@/components/ui/badge"
import i18n from "@/lib/i18n"

export function getSessionStatusBadge(status: string, meaningfulCareOccurred?: boolean | null) {
  switch (status) {
    case "SCHEDULED":
      return (
        <Badge variant="outline" className="bg-primary-50 text-primary-700 border-primary-200 font-bold text-[11px]">
          {i18n.t("management:doctorConsultations.sessionStatus.scheduled")}
        </Badge>
      )
    case "ACTIVE":
      return (
        <Badge className="bg-success-600 hover:bg-success-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
          {i18n.t("management:doctorConsultations.sessionStatus.active")}
        </Badge>
      )
    case "COMPLETED":
      return (
        <Badge variant="secondary" className="bg-slate-100 text-slate-700 font-bold text-[11px] border border-slate-200">
          {i18n.t("management:doctorConsultations.sessionStatus.completed")}
        </Badge>
      )
    case "CANCELLED":
      return meaningfulCareOccurred ? (
        <Badge variant="outline" className="bg-warning-50 text-warning-800 border-warning-300 font-bold text-[11px]">
          {i18n.t("management:doctorConsultations.sessionStatus.cancelledWithCare")}
        </Badge>
      ) : (
        <Badge variant="outline" className="bg-danger-50 text-danger-700 border-danger-200 font-bold text-[11px]">
          {i18n.t("management:doctorConsultations.sessionStatus.cancelled")}
        </Badge>
      )
    case "EXPIRED":
      return (
        <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-300 font-bold text-[11px]">
          {i18n.t("management:doctorConsultations.sessionStatus.expired")}
        </Badge>
      )
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}
