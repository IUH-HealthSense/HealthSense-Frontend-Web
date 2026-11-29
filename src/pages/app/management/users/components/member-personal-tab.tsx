import {
  Activity,
  Calendar,
  Clock,
  Edit3,
  FilePlus,
  HeartPulse,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  UserCheck,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { roleLabel } from "@/constants"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { UserStatusBadge } from "./user-status-badge"
import type { UserItem, AdminMemberDetailResponse } from "@/types/user"
import { formatRecordDate } from "@/lib/formatters"

interface MemberPersonalTabProps {
  user: UserItem | null
  memberDetail: AdminMemberDetailResponse | null
  loading?: boolean
  onEdit?: (user: UserItem) => void
  onFakeRecord?: () => void
}

function getMemberAvatarInitial(displayName?: string): string {
  return displayName ? displayName.charAt(0).toUpperCase() : "M"
}

function MemberProfileOverviewCard({
  user,
  onEdit,
  onFakeRecord,
}: {
  user: UserItem
  onEdit?: (user: UserItem) => void
  onFakeRecord?: () => void
}) {
  const { t } = useTranslation("management")

  return (
    <div className="p-6 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-primary-600 to-primary-500 text-white font-black text-2xl flex items-center justify-center shadow-md shadow-primary-500/20 shrink-0">
            {getMemberAvatarInitial(user.displayName)}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                {user.displayName || t("userDetail.personalTab.noName")}
              </h3>
              <span className="font-mono text-xs font-bold text-slate-400">#{user.id}</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-primary-50 text-primary-800 border border-primary-200">
                {roleLabel(user.role)}
              </span>
              <UserStatusBadge status={user.status} />
            </div>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-4 flex-wrap">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono">{user.email}</span>
              </span>
              {user.phone && (
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-mono">{user.phone}</span>
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onFakeRecord && (
            <Button
              variant="outline"
              size="sm"
              onClick={onFakeRecord}
              className="h-9 rounded-xl border-success-200 bg-success-50/50 text-success-800 hover:bg-success-100 font-extrabold text-xs cursor-pointer"
            >
              <FilePlus className="w-4 h-4 mr-1.5 text-success-600" />
              {t("userDetail.personalTab.createFakeRecord")}
            </Button>
          )}
          {onEdit && (
            <Button
              size="sm"
              onClick={() => onEdit(user)}
              className="h-9 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-extrabold text-xs px-4 shadow-sm shadow-primary-500/20 cursor-pointer"
            >
              <Edit3 className="w-4 h-4 mr-1.5" />
              {t("userDetail.personalTab.edit")}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function MemberDemographicsCard({ user }: { user: UserItem }) {
  const { t } = useTranslation("management")

  return (
    <div className="p-6 rounded-2xl border border-slate-200/80 bg-white shadow-xs space-y-4">
      <div className="flex items-center gap-2 text-slate-700 font-black text-sm">
        <User className="w-4 h-4 text-primary-600" />
        <span>{t("userDetail.personalTab.demographicsTitle")}</span>
      </div>

      <div className="divide-y divide-slate-100 text-xs font-medium">
        <div className="py-3 flex items-center justify-between">
          <span className="text-slate-500 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <span>{t("userDetail.personalTab.dateOfBirth")}</span>
          </span>
          <span className="font-extrabold text-slate-800 font-mono">
            {user.dateOfBirth || t("userDetail.personalTab.notSet")}
          </span>
        </div>
        <div className="py-3 flex items-center justify-between">
          <span className="text-slate-500 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-slate-400" />
            <span>{t("userDetail.personalTab.gender")}</span>
          </span>
          <span className="font-extrabold text-slate-800">
            {user.gender || t("userDetail.personalTab.notSpecified")}
          </span>
        </div>
        <div className="py-3 flex items-center justify-between">
          <span className="text-slate-500 flex items-center gap-2">
            <Phone className="w-4 h-4 text-slate-400" />
            <span>{t("userDetail.personalTab.phone")}</span>
          </span>
          <span className="font-extrabold font-mono text-slate-800">
            {user.phone || t("userDetail.personalTab.notLinked")}
          </span>
        </div>
        <div className="py-3 flex items-center justify-between">
          <span className="text-slate-500 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-slate-400" />
            <span>{t("userDetail.personalTab.address")}</span>
          </span>
          <span className="text-slate-800 text-right max-w-[240px] truncate">
            {user.address || t("userDetail.personalTab.notConfigured")}
          </span>
        </div>
      </div>
    </div>
  )
}

function MemberAccountSnapshotCard({
  user,
  memberDetail,
}: {
  user: UserItem
  memberDetail: AdminMemberDetailResponse | null
}) {
  const { t } = useTranslation("management")
  const latestRecord = memberDetail?.latestHealthRecord
  const totalHealthRecords = memberDetail?.totalHealthRecords ?? 0

  return (
    <div className="p-6 rounded-2xl border border-slate-200/80 bg-white shadow-xs space-y-4">
      <div className="flex items-center gap-2 text-slate-700 font-black text-sm">
        <ShieldCheck className="w-4 h-4 text-success-600" />
        <span>{t("userDetail.personalTab.accountTitle")}</span>
      </div>

      <div className="divide-y divide-slate-100 text-xs font-medium">
        <div className="py-3 flex items-center justify-between">
          <span className="text-slate-500">{t("userDetail.personalTab.operationalStatus")}</span>
          <UserStatusBadge status={user.status} />
        </div>
        <div className="py-3 flex items-center justify-between">
          <span className="text-slate-500 flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            <span>{t("userDetail.personalTab.registeredAt")}</span>
          </span>
          <span className="font-mono text-slate-800">{formatRecordDate(user.createdAt)}</span>
        </div>
        <div className="py-3 flex items-center justify-between">
          <span className="text-slate-500 flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary-600" />
            <span>{t("userDetail.personalTab.totalRecords")}</span>
          </span>
          <Badge variant="secondary" className="font-extrabold text-primary-700 bg-primary-50">
            {t("userDetail.personalTab.recordCount", { count: totalHealthRecords })}
          </Badge>
        </div>
        {latestRecord && (
          <div className="py-3 flex items-center justify-between">
            <span className="text-slate-500 flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-danger-500" />
              <span>{t("userDetail.personalTab.latestResult")}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className="font-bold">
                {latestRecord.predictionLabel || latestRecord.status || t("userDetail.personalTab.saved")}
              </Badge>
              {latestRecord.confidence != null && (
                <span className="font-mono text-[11px] text-slate-500">
                  ({(latestRecord.confidence * 100).toFixed(1)}%)
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function MemberPersonalTab({
  user,
  memberDetail,
  loading,
  onEdit,
  onFakeRecord,
}: MemberPersonalTabProps) {
  const { t } = useTranslation("management")

  if (!user) {
    const emptyKey = loading ? "userDetail.personalTab.loading" : "userDetail.personalTab.notFound"
    return (
      <div className="py-16 text-center text-slate-400 font-medium text-xs">{t(emptyKey)}</div>
    )
  }

  return (
    <div className="space-y-6">
      <MemberProfileOverviewCard user={user} onEdit={onEdit} onFakeRecord={onFakeRecord} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <MemberDemographicsCard user={user} />
        <MemberAccountSnapshotCard user={user} memberDetail={memberDetail} />
      </div>
    </div>
  )
}
