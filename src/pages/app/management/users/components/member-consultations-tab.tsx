import { useState, useEffect, useCallback } from "react"
import { Eye, ChevronLeft, ChevronRight, Loader2, Inbox, RefreshCw, AlertTriangle, ShieldAlert } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { consultationApi } from "@/services"
import type { ConsultationSessionResponse, ConsultationSessionPage } from "@/types/consultation"
import { formatRecordDate, formatVND } from "@/lib/formatters"
import { ConsultationSessionDetailDialog } from "./consultation-session-detail-dialog"
import { ConsultationSessionStatusBadge } from "./consultation-session-badges"

interface MemberConsultationsTabProps {
  memberId: string | number
  memberDisplayName?: string
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

const TAB_SUMMARY_CLOSURE_SPECS: Record<string, { className: string; labelKey: string }> = {
  FINALIZED: {
    className: "bg-success-50 text-success-700 border-success-300 font-bold",
    labelKey: "userDetail.consultationsTab.summaryStatus.finalized",
  },
  ESCALATED: {
    className: "bg-danger-50 text-danger-700 border-danger-300 font-bold",
    labelKey: "userDetail.consultationsTab.summaryStatus.escalated",
  },
  PENDING: {
    className: "bg-warning-50 text-warning-700 border-warning-300 font-bold",
    labelKey: "userDetail.consultationsTab.summaryStatus.pending",
  },
}

function normalizeMemberSessionsPage(
  pageData: ConsultationSessionPage | undefined,
  memberId: string | number,
  size: number
) {
  const rawList = pageData?.content || []
  const memberSessions = rawList.filter((s) => String(s.memberId) === String(memberId))
  const hasFiltered = memberSessions.length !== rawList.length
  const list = hasFiltered ? memberSessions : rawList
  const totalElements = hasFiltered
    ? memberSessions.length
    : pageData?.totalElements || list.length
  const totalPages = hasFiltered
    ? Math.ceil(memberSessions.length / size) || 1
    : pageData?.totalPages || 1
  return { list, totalElements, totalPages }
}

function TabSummaryClosureBadge({ status }: { status?: string | null }) {
  const { t } = useTranslation("management")
  if (!status) return <span className="text-slate-400 font-mono">—</span>

  const spec = TAB_SUMMARY_CLOSURE_SPECS[status]
  if (!spec) return <Badge variant="outline">{status}</Badge>

  return <Badge className={spec.className}>{t(spec.labelKey)}</Badge>
}

function ConsultationPackageCell({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")

  if (session.packagePriceSnapshot != null) {
    return (
      <div>
        <span className="font-bold text-success-700">
          {formatVND(session.packagePriceSnapshot)}
        </span>
        {session.packageDurationDaysSnapshot && (
          <span className="text-slate-400 text-[10px] block">
            {t("userDetail.common.days", { count: session.packageDurationDaysSnapshot })}
          </span>
        )}
      </div>
    )
  }

  if (session.packageId) {
    return (
      <span className="font-mono text-slate-600">
        {t("userDetail.consultationsTab.packageFallback", { id: session.packageId })}
      </span>
    )
  }

  return <span className="text-slate-400">—</span>
}

function ConsultationFlagsCell({ session }: { session: ConsultationSessionResponse }) {
  const { t } = useTranslation("management")
  const hasFlags = session.operationalReviewRequired || session.exceptionalOverride

  return (
    <div className="flex items-center justify-center gap-1">
      {session.operationalReviewRequired && (
        <span
          title={t("userDetail.consultationsTab.operationalReviewTooltip")}
          className="text-danger-600 bg-danger-50 p-1 rounded-md"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
        </span>
      )}
      {session.exceptionalOverride && (
        <span
          title={t("userDetail.consultationsTab.exceptionalOverrideTooltip")}
          className="text-warning-600 bg-warning-50 p-1 rounded-md"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
        </span>
      )}
      {!hasFlags && <span className="text-slate-300 font-mono">—</span>}
    </div>
  )
}

function ConsultationSessionRow({
  session,
  memberDisplayName,
  onSelect,
}: {
  session: ConsultationSessionResponse
  memberDisplayName?: string
  onSelect: (session: ConsultationSessionResponse) => void
}) {
  const { t } = useTranslation("management")
  const doctorFallback = session.doctorId
    ? t("userDetail.common.doctorFallback", { id: session.doctorId })
    : t("userDetail.common.unassigned")

  return (
    <tr className="hover:bg-slate-50/80 transition-colors">
      <td className="py-3.5 px-4 font-mono font-bold text-slate-700">#{session.id}</td>
      <td className="py-3.5 px-4">
        <div className="font-extrabold text-slate-900 truncate max-w-[110px]">
          {session.memberDisplayName || memberDisplayName || `#${session.memberId}`}
        </div>
        <div className="text-[10px] font-mono text-slate-400">#{session.memberId}</div>
      </td>
      <td className="py-3.5 px-4">
        <div className="font-bold text-slate-800 truncate max-w-[120px]">
          {session.doctorDisplayName || doctorFallback}
        </div>
        {session.doctorId && (
          <div className="text-[10px] font-mono text-slate-400">#{session.doctorId}</div>
        )}
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <ConsultationSessionStatusBadge status={session.status} />
      </td>
      <td className="py-3.5 px-4 text-[11px]">
        <span className="font-bold text-slate-700">{session.flowType || "STANDARD"}</span>
        <span className="text-slate-400 text-[10px] block">{session.sourceType || "REGULAR"}</span>
      </td>
      <td className="py-3.5 px-4 text-[11px]">
        <ConsultationPackageCell session={session} />
      </td>
      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap text-[11px]">
        {formatRecordDate(session.startedAt || session.activatedAt)}
      </td>
      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap text-[11px]">
        {formatRecordDate(session.completedAt || session.closedAt || session.endsAt)}
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <TabSummaryClosureBadge status={session.summaryClosureStatus} />
      </td>
      <td className="py-3.5 px-4 max-w-[140px]">
        {session.lastMessagePreview ? (
          <span className="truncate block text-[11px] text-slate-600 italic" title={session.lastMessagePreview}>
            "{session.lastMessagePreview}"
          </span>
        ) : (
          <span className="text-slate-400 font-mono text-[11px]">—</span>
        )}
      </td>
      <td className="py-3.5 px-4 text-center whitespace-nowrap">
        <ConsultationFlagsCell session={session} />
      </td>
      <td className="py-3.5 px-4 text-right whitespace-nowrap">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onSelect(session)}
          className="h-8 px-2.5 rounded-lg text-slate-600 hover:text-primary-600 hover:bg-primary-50 font-bold text-xs cursor-pointer"
          title={t("userDetail.consultationsTab.viewDetailTooltip")}
        >
          <Eye className="w-4 h-4 mr-1" />
          <span>{t("userDetail.common.detail")}</span>
        </Button>
      </td>
    </tr>
  )
}

function ConsultationsTableBody({
  loading,
  sessions,
  memberDisplayName,
  onSelectSession,
}: {
  loading: boolean
  sessions: ConsultationSessionResponse[]
  memberDisplayName?: string
  onSelectSession: (session: ConsultationSessionResponse) => void
}) {
  const { t } = useTranslation("management")

  if (loading && sessions.length === 0) {
    return (
      <tr>
        <td colSpan={12} className="py-16 text-center text-slate-400">
          <div className="flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-7 h-7 text-primary-600 animate-spin" />
            <span className="text-sm font-bold text-slate-700">
              {t("userDetail.consultationsTab.loading")}
            </span>
          </div>
        </td>
      </tr>
    )
  }

  if (sessions.length === 0) {
    return (
      <tr>
        <td colSpan={12} className="py-16 text-center text-slate-400">
          <div className="flex flex-col items-center justify-center gap-2.5">
            <div className="p-4 rounded-full bg-slate-50 text-slate-400 border border-slate-200">
              <Inbox className="w-8 h-8" />
            </div>
            <h4 className="text-base font-extrabold text-slate-800">
              {t("userDetail.consultationsTab.emptyTitle")}
            </h4>
            <p className="text-xs text-slate-500 max-w-sm">
              {t("userDetail.consultationsTab.emptyDescription")}
            </p>
          </div>
        </td>
      </tr>
    )
  }

  return (
    <>
      {sessions.map((session) => (
        <ConsultationSessionRow
          key={session.id}
          session={session}
          memberDisplayName={memberDisplayName}
          onSelect={onSelectSession}
        />
      ))}
    </>
  )
}

function PaginationStepButton({
  direction,
  label,
  disabled,
  onClick,
}: {
  direction: "prev" | "next"
  label: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={disabled}
      onClick={onClick}
      className="h-8 px-2.5 rounded-lg border-slate-200 font-bold hover:bg-white text-xs cursor-pointer disabled:opacity-50"
    >
      {direction === "prev" && <ChevronLeft className="w-4 h-4 mr-1" />}
      <span>{label}</span>
      {direction === "next" && <ChevronRight className="w-4 h-4 ml-1" />}
    </Button>
  )
}

function ConsultationsPaginationBar({
  page,
  size,
  totalElements,
  totalPages,
  loading,
  onSizeChange,
  onPrevPage,
  onNextPage,
}: {
  page: number
  size: number
  totalElements: number
  totalPages: number
  loading: boolean
  onSizeChange: (nextSize: number) => void
  onPrevPage: () => void
  onNextPage: () => void
}) {
  const { t } = useTranslation("management")
  const startItem = totalElements === 0 ? 0 : (page - 1) * size + 1
  const endItem = Math.min(page * size, totalElements)

  return (
    <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs font-bold text-slate-500">
      <div className="flex items-center gap-4">
        <span>
          <Trans
            t={t}
            i18nKey="userDetail.pagination.showingSessions"
            values={{ start: startItem, end: endItem, total: totalElements }}
            components={{ strong: <strong className="text-slate-800" /> }}
          />
        </span>

        <label className="flex items-center gap-2 border-l border-slate-200 pl-4">
          <span>{t("userDetail.pagination.rowsPerPage")}</span>
          <select
            aria-label={t("userDetail.pagination.rowsPerPageAria")}
            value={size}
            onChange={(e) => onSizeChange(Number(e.target.value))}
            disabled={loading}
            className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <nav className="flex items-center gap-2" aria-label="Pagination">
        <span className="text-xs mr-2">
          <Trans
            t={t}
            i18nKey="userDetail.pagination.pageOf"
            values={{ page, total: Math.max(1, totalPages) }}
            components={{ strong: <strong className="text-slate-800" /> }}
          />
        </span>
        <PaginationStepButton
          direction="prev"
          label={t("userDetail.pagination.previous")}
          disabled={page <= 1 || loading}
          onClick={onPrevPage}
        />
        <PaginationStepButton
          direction="next"
          label={t("userDetail.pagination.next")}
          disabled={page >= totalPages || loading}
          onClick={onNextPage}
        />
      </nav>
    </div>
  )
}

export function MemberConsultationsTab({ memberId, memberDisplayName }: MemberConsultationsTabProps) {
  const { t } = useTranslation("management")
  const [sessions, setSessions] = useState<ConsultationSessionResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(10)
  const [totalElements, setTotalElements] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedSession, setSelectedSession] = useState<ConsultationSessionResponse | null>(null)

  const fetchSessions = useCallback(async () => {
    if (!memberId) return
    setLoading(true)
    try {
      const response = await consultationApi.listAdminSessions({ page, size, memberId })
      const normalized = normalizeMemberSessionsPage(response.data, memberId, size)
      setSessions(normalized.list)
      setTotalElements(normalized.totalElements)
      setTotalPages(normalized.totalPages)
    } catch (error) {
      console.error("Failed to load member consultation sessions:", error)
      setSessions([])
      setTotalElements(0)
      setTotalPages(1)
    } finally {
      setLoading(false)
    }
  }, [memberId, page, size])

  useEffect(() => {
    void fetchSessions()
  }, [fetchSessions])

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h3 className="text-base font-black text-slate-900 tracking-tight">
            {t("userDetail.consultationsTab.title", { count: totalElements })}
          </h3>
          <p className="text-xs text-slate-500">{t("userDetail.consultationsTab.description")}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchSessions}
          disabled={loading}
          className="h-8 px-3 rounded-xl border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          {t("userDetail.common.refresh")}
        </Button>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden flex flex-col justify-between">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4 w-16">{t("userDetail.consultationsTab.columns.sessionCode")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.member")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.doctor")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.status")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.typeSource")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.package")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.start")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.end")}</th>
                <th className="py-3.5 px-4">{t("userDetail.consultationsTab.columns.summary")}</th>
                <th className="py-3.5 px-4 max-w-[140px]">{t("userDetail.consultationsTab.columns.lastMessage")}</th>
                <th className="py-3.5 px-4 text-center">{t("userDetail.consultationsTab.columns.flags")}</th>
                <th className="py-3.5 px-4 text-right w-24">{t("userDetail.consultationsTab.columns.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium">
              <ConsultationsTableBody
                loading={loading}
                sessions={sessions}
                memberDisplayName={memberDisplayName}
                onSelectSession={setSelectedSession}
              />
            </tbody>
          </table>
        </div>

        <ConsultationsPaginationBar
          page={page}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          loading={loading}
          onSizeChange={(nextSize) => {
            setSize(nextSize)
            setPage(1)
          }}
          onPrevPage={() => setPage((p) => p - 1)}
          onNextPage={() => setPage((p) => p + 1)}
        />
      </div>

      <ConsultationSessionDetailDialog
        session={selectedSession}
        open={Boolean(selectedSession)}
        onOpenChange={(open) => !open && setSelectedSession(null)}
      />
    </div>
  )
}
