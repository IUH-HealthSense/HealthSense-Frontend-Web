import { useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Trans, useTranslation } from "react-i18next"
import type { TFunction } from "i18next"
import {
  Eye,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  Calendar,
  Clock,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  FileText,
  Search,
  RefreshCw,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { DoctorConsultationSessionResponse } from "@/types/consultation"
import { formatDate } from "@/pages/app/general/consultations/components/shared"
import i18n from "@/lib/i18n"

import { getSessionStatusBadge } from "./session-status-badge"

interface DoctorSessionsTableProps {
  sessions: DoctorConsultationSessionResponse[]
  loading?: boolean
  page: number
  size: number
  totalElements: number
  totalPages: number
  onPageChange: (newPage: number) => void
  onSizeChange: (newSize: number) => void
  onRefresh: () => void
  onViewDetail: (sessionId: string | number) => void
}

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const

const STATUS_FILTER_OPTIONS = [
  { value: "ALL", labelKey: "doctorConsultations.sessionsTable.filters.all", className: "text-xs font-medium" },
  { value: "ACTIVE", labelKey: "doctorConsultations.sessionsTable.filters.active", className: "text-xs font-bold text-success-600" },
  { value: "SCHEDULED", labelKey: "doctorConsultations.sessionsTable.filters.scheduled", className: "text-xs font-medium text-primary-600" },
  { value: "SUMMARY_PENDING", labelKey: "doctorConsultations.sessionsTable.filters.summaryPending", className: "text-xs font-bold text-warning-600" },
  { value: "COMPLETED", labelKey: "doctorConsultations.sessionsTable.filters.completed", className: "text-xs font-medium text-slate-600" },
  { value: "CANCELLED", labelKey: "doctorConsultations.sessionsTable.filters.cancelled", className: "text-xs font-medium text-danger-600" },
  { value: "EXPIRED", labelKey: "doctorConsultations.sessionsTable.filters.expired", className: "text-xs font-medium text-slate-600" },
] as const

function isSummaryFinalized(session: DoctorConsultationSessionResponse): boolean {
  return (
    session.summaryClosureStatus === "SUMMARY_FINALIZED" ||
    session.summaryClosureStatus === "FINALIZED"
  )
}

function matchesStatusFilter(
  session: DoctorConsultationSessionResponse,
  statusFilter: string
): boolean {
  if (statusFilter === "ALL") return true
  if (statusFilter === "SUMMARY_PENDING") {
    return session.status === "COMPLETED" && !isSummaryFinalized(session)
  }
  return session.status === statusFilter
}

function matchesSearchTerm(
  session: DoctorConsultationSessionResponse,
  rawTerm: string
): boolean {
  const query = rawTerm.toLowerCase().trim()
  if (!query) return true
  const memberId = session.member?.userId || session.memberId
  const memberName = session.member?.displayName || session.memberDisplayName
  return (
    String(session.id).toLowerCase().includes(query) ||
    Boolean(memberId && String(memberId).toLowerCase().includes(query)) ||
    Boolean(memberName?.toLowerCase().includes(query)) ||
    Boolean(session.packageNameSnapshot?.toLowerCase().includes(query))
  )
}

function compareSessions(
  a: DoctorConsultationSessionResponse,
  b: DoctorConsultationSessionResponse
): number {
  const aActive = a.status === "ACTIVE" ? 1 : 0
  const bActive = b.status === "ACTIVE" ? 1 : 0
  if (aActive !== bActive) return bActive - aActive

  const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
  const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
  if (timeA !== timeB) return timeB - timeA

  return String(b.id).localeCompare(String(a.id), undefined, { numeric: true })
}

function filterAndSortSessions(
  sessions: DoctorConsultationSessionResponse[],
  statusFilter: string,
  searchTerm: string
): DoctorConsultationSessionResponse[] {
  return sessions
    .filter((s) => matchesStatusFilter(s, statusFilter) && matchesSearchTerm(s, searchTerm))
    .sort(compareSessions)
}

function resolveMemberInfo(
  session: DoctorConsultationSessionResponse,
  t: TFunction<"management">
) {
  const memberId = session.member?.userId || session.memberId
  const memberName =
    session.member?.displayName ||
    session.memberDisplayName ||
    t("doctorConsultations.sessionsTable.patientFallback", { id: memberId || session.id })
  const subtitle = memberId
    ? t("doctorConsultations.sessionsTable.memberId", { id: memberId })
    : t("doctorConsultations.sessionsTable.sessionNumber", { id: session.id })
  return { memberName, initial: memberName.charAt(0).toUpperCase(), subtitle }
}

function getSummaryStatusBadge(session: DoctorConsultationSessionResponse) {
  if (session.status !== "COMPLETED") {
    if (session.status === "ACTIVE") {
      return (
        <span className="text-[11px] text-slate-400 font-medium italic">
          {i18n.t("management:doctorConsultations.summaryStatus.afterSession")}
        </span>
      )
    }
    return <span className="text-slate-300 font-mono text-xs">—</span>
  }

  const closureStatus = session.summaryClosureStatus
  const isOverdue =
    closureStatus === "SUMMARY_OVERDUE" ||
    (Boolean(session.summaryDueAt) && new Date(session.summaryDueAt!).getTime() <= Date.now())

  if (isSummaryFinalized(session)) {
    return (
      <div className="flex flex-col gap-0.5 items-start">
        <Badge className="bg-success-50 text-success-700 border-success-300 font-bold text-[11px] flex items-center gap-1 shadow-2xs">
          <CheckCircle2 className="w-3 h-3 text-success-600" />
          {i18n.t("management:doctorConsultations.summaryStatus.finalized")}
        </Badge>
        <span className="text-[10px] text-slate-400">
          {i18n.t("management:doctorConsultations.summaryStatus.locked")}
        </span>
      </div>
    )
  }

  if (session.hasDraft) {
    return (
      <div className="flex flex-col gap-0.5 items-start">
        <Badge className="bg-warning-50 text-warning-800 border-warning-300 font-bold text-[11px] flex items-center gap-1 shadow-2xs">
          <Clock className="w-3 h-3 text-warning-600" />
          {i18n.t("management:doctorConsultations.summaryStatus.draft")}
        </Badge>
        <span className="text-[10px] text-warning-700 font-medium">
          {i18n.t("management:doctorConsultations.summaryStatus.notCompleted")}
        </span>
      </div>
    )
  }

  if (isOverdue) {
    return (
      <div className="flex flex-col gap-0.5 items-start">
        <Badge className="bg-danger-50 text-danger-700 border-danger-300 font-extrabold text-[11px] flex items-center gap-1 shadow-2xs">
          <AlertCircle className="w-3 h-3 text-danger-600" />
          {i18n.t("management:doctorConsultations.summaryStatus.overdue")}
        </Badge>
        <span className="text-[10px] text-danger-600 font-bold">
          {i18n.t("management:doctorConsultations.summaryStatus.notSummarized")}
        </span>
      </div>
    )
  }

  if (closureStatus === "ESCALATED") {
    return (
      <div className="flex flex-col gap-0.5 items-start">
        <Badge className="bg-primary-50 text-primary-700 border-primary-300 font-bold text-[11px]">
          {i18n.t("management:doctorConsultations.summaryStatus.escalated")}
        </Badge>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-0.5 items-start">
      <Badge className="bg-warning-50 text-warning-800 border-warning-300 font-extrabold text-[11px] flex items-center gap-1 animate-pulse shadow-2xs">
        <Clock className="w-3 h-3 text-warning-600" />
        {i18n.t("management:doctorConsultations.summaryStatus.notSummarized")}
      </Badge>
      <span className="text-[10px] text-warning-700 font-semibold">
        {session.summaryDueAt
          ? i18n.t("management:doctorConsultations.summaryStatus.due", {
              date: formatDate(session.summaryDueAt),
            })
          : i18n.t("management:doctorConsultations.summaryStatus.deadline")}
      </span>
    </div>
  )
}

function SessionsToolbar({
  searchTerm,
  statusFilter,
  loading,
  hasSessions,
  activeSessionCount,
  onSearchChange,
  onStatusFilterChange,
  onRefresh,
  onOpenQuickWorkspace,
}: {
  searchTerm: string
  statusFilter: string
  loading: boolean
  hasSessions: boolean
  activeSessionCount: number
  onSearchChange: (value: string) => void
  onStatusFilterChange: (value: string) => void
  onRefresh: () => void
  onOpenQuickWorkspace: () => void
}) {
  const { t } = useTranslation("management")

  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
      <div className="flex flex-1 items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            type="text"
            placeholder={t("doctorConsultations.sessionsTable.searchPlaceholder")}
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9 text-xs rounded-xl bg-slate-50/70 border-slate-200 focus:bg-white transition"
          />
        </div>

        <div className="w-[180px]">
          <Select value={statusFilter} onValueChange={onStatusFilterChange}>
            <SelectTrigger className="h-9 text-xs rounded-xl bg-slate-50/70 border-slate-200">
              <SelectValue placeholder={t("doctorConsultations.sessionsTable.filterPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className={opt.className}>
                  {t(opt.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="h-9 px-3 rounded-xl border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          {t("doctorConsultations.sessionsTable.refresh")}
        </Button>
      </div>

      {hasSessions && (
        <Button
          size="sm"
          onClick={onOpenQuickWorkspace}
          className="h-9 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-extrabold text-xs flex items-center gap-2 shadow-xs shrink-0 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          <span>
            {activeSessionCount > 0
              ? t("doctorConsultations.sessionsTable.enterCurrentSession")
              : t("doctorConsultations.sessionsTable.viewLatestSession")}
          </span>
          {activeSessionCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-white text-primary-700">
              {t("doctorConsultations.sessionsTable.activeCount", { count: activeSessionCount })}
            </span>
          )}
        </Button>
      )}
    </div>
  )
}

function SessionClinicalAttention({ session }: { session: DoctorConsultationSessionResponse }) {
  const { t } = useTranslation("management")

  if (session.unresolvedAttentionCount > 0) {
    return (
      <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-warning-50 border border-warning-200 text-warning-800 text-[11px] font-bold">
        <AlertTriangle className="w-3.5 h-3.5 text-warning-500 shrink-0" />
        <span>
          {t("doctorConsultations.sessionsTable.recordsToReview", {
            count: session.unresolvedAttentionCount,
          })}
        </span>
      </div>
    )
  }

  if (session.status === "CANCELLED" && session.meaningfulCareOccurred) {
    return (
      <div className="inline-flex items-center gap-1.5 text-[11px] text-warning-700">
        <FileText className="w-3.5 h-3.5 text-warning-500 shrink-0" />
        <span>{t("doctorConsultations.sessionsTable.careOccurred")}</span>
      </div>
    )
  }

  return <span className="text-slate-300">—</span>
}

function SessionPrimaryAction({
  session,
  onNavigate,
}: {
  session: DoctorConsultationSessionResponse
  onNavigate: (path: string) => void
}) {
  const { t } = useTranslation("management")

  if (session.status === "ACTIVE") {
    return (
      <Button
        size="sm"
        onClick={() => onNavigate(`/app/management/doctor/consultations/${session.id}`)}
        className="h-8 px-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>{t("doctorConsultations.sessionsTable.enterSession")}</span>
      </Button>
    )
  }

  if (session.status === "COMPLETED") {
    if (isSummaryFinalized(session)) {
      return (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onNavigate(`/app/management/doctor/consultations/${session.id}?tab=summary`)}
          className="h-8 px-2.5 rounded-lg border-success-300 text-success-700 hover:bg-success-50 hover:border-success-400 font-bold text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-success-600" />
          <span>{t("doctorConsultations.sessionsTable.viewSummary")}</span>
        </Button>
      )
    }

    return (
      <Button
        size="sm"
        onClick={() => onNavigate(`/app/management/doctor/consultations/${session.id}?tab=summary`)}
        className="h-8 px-2.5 rounded-lg bg-warning-500 hover:bg-warning-600 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer animate-pulse"
      >
        <FileText className="w-3.5 h-3.5" />
        <span>
          {session.hasDraft
            ? t("doctorConsultations.sessionsTable.continueSummary")
            : t("doctorConsultations.sessionsTable.createSummary")}
        </span>
      </Button>
    )
  }

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => onNavigate(`/app/management/doctor/consultations/${session.id}`)}
      className="h-8 px-2.5 rounded-lg border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
    >
      <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
      <span>{t("doctorConsultations.sessionsTable.viewSession")}</span>
    </Button>
  )
}

function SessionTableRow({
  session,
  onNavigate,
  onViewDetail,
}: {
  session: DoctorConsultationSessionResponse
  onNavigate: (path: string) => void
  onViewDetail: (sessionId: string | number) => void
}) {
  const { t } = useTranslation("management")
  const member = resolveMemberInfo(session, t)

  return (
    <tr className="hover:bg-slate-50/80 transition-colors">
      <td className="py-3.5 px-5 font-mono font-extrabold text-slate-700 text-xs">
        #{session.id}
      </td>
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-primary-50 border border-primary-200 text-primary-700 font-extrabold flex items-center justify-center text-xs shrink-0">
            {member.initial}
          </div>
          <div className="min-w-0">
            <p className="font-extrabold text-slate-800 text-xs truncate max-w-[160px]">
              {member.memberName}
            </p>
            <p className="text-[11px] font-mono text-slate-400">{member.subtitle}</p>
          </div>
        </div>
      </td>
      <td className="py-3.5 px-4">
        <span className="text-xs font-semibold text-slate-700 line-clamp-1 max-w-[160px]">
          {session.packageNameSnapshot || t("doctorConsultations.sessionsTable.defaultPackage")}
        </span>
      </td>
      <td className="py-3.5 px-4 text-slate-600">
        <div className="flex items-center gap-1.5 text-[11px]">
          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>{formatDate(session.startedAt)}</span>
        </div>
      </td>
      <td className="py-3.5 px-4 text-slate-600">
        <div className="flex items-center gap-1.5 text-[11px]">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>{session.endsAt ? formatDate(session.endsAt) : "—"}</span>
        </div>
      </td>
      <td className="py-3.5 px-4">
        <div className="flex flex-col gap-1 items-start">
          {getSessionStatusBadge(session.status, session.meaningfulCareOccurred)}
        </div>
      </td>
      <td className="py-3.5 px-4">{getSummaryStatusBadge(session)}</td>
      <td className="py-3.5 px-4">
        <SessionClinicalAttention session={session} />
      </td>
      <td className="py-3.5 px-5 text-right">
        <div className="flex items-center justify-end gap-1.5">
          <SessionPrimaryAction session={session} onNavigate={onNavigate} />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onViewDetail(session.id)}
            className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
            title={t("doctorConsultations.sessionsTable.viewDetails")}
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  )
}

function SessionsPaginationFooter({
  page,
  size,
  totalElements,
  totalPages,
  loading,
  onPageChange,
  onSizeChange,
}: {
  page: number
  size: number
  totalElements: number
  totalPages: number
  loading: boolean
  onPageChange: (newPage: number) => void
  onSizeChange: (newSize: number) => void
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
            i18nKey="doctorConsultations.sessionsTable.pagination.showing"
            values={{ start: startItem, end: endItem, total: totalElements }}
            components={{ strong: <strong className="text-slate-800" /> }}
          />
        </span>

        <label className="flex items-center gap-2 border-l border-slate-200 pl-4">
          <span>{t("doctorConsultations.sessionsTable.pagination.rowsPerPage")}</span>
          <select
            aria-label={t("doctorConsultations.sessionsTable.pagination.rowsPerPageAria")}
            value={size}
            onChange={(e) => onSizeChange(Number(e.target.value))}
            disabled={loading}
            className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
          >
            {PAGE_SIZE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs mr-2">
          <Trans
            t={t}
            i18nKey="doctorConsultations.sessionsTable.pagination.pageOf"
            values={{ page, total: Math.max(1, totalPages) }}
            components={{ strong: <strong className="text-slate-800" /> }}
          />
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={page <= 1 || loading}
          onClick={() => onPageChange(page - 1)}
          className="h-8 px-2.5 rounded-lg border-slate-200 font-bold hover:bg-white text-xs cursor-pointer disabled:opacity-50"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          <span>{t("doctorConsultations.sessionsTable.pagination.previous")}</span>
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= totalPages || loading}
          onClick={() => onPageChange(page + 1)}
          className="h-8 px-2.5 rounded-lg border-slate-200 font-bold hover:bg-white text-xs cursor-pointer disabled:opacity-50"
        >
          <span>{t("doctorConsultations.sessionsTable.pagination.next")}</span>
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>
    </div>
  )
}

export function DoctorSessionsTable({
  sessions,
  loading = false,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  onRefresh,
  onViewDetail,
}: DoctorSessionsTableProps) {
  const navigate = useNavigate()
  const { t } = useTranslation("management")
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")

  const filteredSessions = useMemo(
    () => filterAndSortSessions(sessions, statusFilter, searchTerm),
    [sessions, statusFilter, searchTerm]
  )

  const activeSessionCount = useMemo(
    () => sessions.filter((s) => s.status === "ACTIVE").length,
    [sessions]
  )

  const handleOpenQuickWorkspace = () => {
    const targetSession = sessions.find((s) => s.status === "ACTIVE") || sessions[0]
    if (targetSession) {
      navigate(`/app/management/doctor/consultations/${targetSession.id}`)
    }
  }

  const isFiltered = Boolean(searchTerm) || statusFilter !== "ALL"

  return (
    <div className="space-y-4">
      <SessionsToolbar
        searchTerm={searchTerm}
        statusFilter={statusFilter}
        loading={loading}
        hasSessions={sessions.length > 0}
        activeSessionCount={activeSessionCount}
        onSearchChange={setSearchTerm}
        onStatusFilterChange={setStatusFilter}
        onRefresh={onRefresh}
        onOpenQuickWorkspace={handleOpenQuickWorkspace}
      />

      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden flex flex-col justify-between">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1050px]">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-5 w-20">{t("doctorConsultations.sessionsTable.columns.sessionId")}</th>
                <th className="py-3.5 px-4">{t("doctorConsultations.sessionsTable.columns.patient")}</th>
                <th className="py-3.5 px-4">{t("doctorConsultations.sessionsTable.columns.package")}</th>
                <th className="py-3.5 px-4">{t("doctorConsultations.sessionsTable.columns.startedAt")}</th>
                <th className="py-3.5 px-4">{t("doctorConsultations.sessionsTable.columns.endsAt")}</th>
                <th className="py-3.5 px-4">{t("doctorConsultations.sessionsTable.columns.status")}</th>
                <th className="py-3.5 px-4">{t("doctorConsultations.sessionsTable.columns.summary")}</th>
                <th className="py-3.5 px-4">{t("doctorConsultations.sessionsTable.columns.clinicalAttention")}</th>
                <th className="py-3.5 px-5 text-right w-44">{t("doctorConsultations.sessionsTable.columns.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium">
              {loading && sessions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Loader2 className="w-7 h-7 text-primary-600 animate-spin" />
                      <span className="text-sm font-bold text-slate-700">
                        {t("doctorConsultations.sessionsTable.loading")}
                      </span>
                    </div>
                  </td>
                </tr>
              ) : filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2.5">
                      <div className="p-4 rounded-full bg-slate-50 text-slate-400 border border-slate-200">
                        <Inbox className="w-8 h-8" />
                      </div>
                      <h4 className="text-base font-extrabold text-slate-800">
                        {t("doctorConsultations.sessionsTable.emptyTitle")}
                      </h4>
                      <p className="text-xs text-slate-500 max-w-sm">
                        {isFiltered
                          ? t("doctorConsultations.sessionsTable.emptyFiltered")
                          : t("doctorConsultations.sessionsTable.emptyNone")}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => (
                  <SessionTableRow
                    key={session.id}
                    session={session}
                    onNavigate={navigate}
                    onViewDetail={onViewDetail}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <SessionsPaginationFooter
          page={page}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          loading={loading}
          onPageChange={onPageChange}
          onSizeChange={onSizeChange}
        />
      </div>
    </div>
  )
}
