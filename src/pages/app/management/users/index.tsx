import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { Trans, useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"
import { ShieldAlert, Sparkles, Plus } from "lucide-react"
import { useDebounce } from "@/hooks/use-debounce"
import { useAppShell } from "@/components/layout/app-shell-context"
import { Page, PageBody, PageHeader } from "@/components/layout/page"
import { LifestyleStripBanner } from "@/components/illustrations/lifestyle"
import { Button } from "@/components/ui/button"
import { USER_ROLES } from "@/constants"
import type { UserRole } from "@/types/auth"
import { userManagementApi } from "@/services"
import type {
  UserItem,
  UserCreateRequest,
  UserUpdateRequest,
  UserPageResponse,
  UserAccountStatus as AccountStatus,
} from "@/types/user"
import { UserRoleTabs } from "@/pages/app/management/users/components/user-role-tabs"
import { UserTableHeader } from "@/pages/app/management/users/components/user-table-header"
import { UserTable } from "@/pages/app/management/users/components/user-table"
import { UserFormModal } from "@/pages/app/management/users/components/user-form-modal"
import { UserDetailDrawer } from "@/pages/app/management/users/components/user-detail-drawer"
import { UserDeleteDialog } from "@/pages/app/management/users/components/user-delete-dialog"
import { UserFakeRecordDialog } from "@/pages/app/management/users/components/user-fake-record-dialog"
import { UserStatusAlert } from "@/pages/app/management/users/components/user-status-alert"
import { DoctorCareProfileDialog } from "@/pages/app/general/consultations/components/doctor-care-profile-dialog"

const ROLE_DISPLAY_LABEL_KEYS: Partial<Record<UserRole, string>> = {
  [USER_ROLES.MEMBER]: "users.page.roleLabel.member",
  [USER_ROLES.DOCTOR]: "users.page.roleLabel.doctor",
  [USER_ROLES.ADMIN]: "users.page.roleLabel.admin",
}

function normalizeUserPage(
  pageData: UserPageResponse | undefined,
  selectedRole: UserRole,
  size: number
) {
  const serverList = pageData?.content ?? pageData?.items ?? []
  const userList = selectedRole
    ? serverList.filter((user) => user.role === selectedRole)
    : serverList
  const hasMixedRoles = userList.length !== serverList.length
  const total = hasMixedRoles ? userList.length : pageData?.totalElements ?? userList.length
  const pages = hasMixedRoles
    ? Math.ceil(total / size) || 1
    : pageData?.totalPages ?? (Math.ceil(total / size) || 1)

  return { userList, total, pages }
}

function extractApiErrorMessage(error: unknown, fallback: string): string {
  const err = error as { message?: string; response?: { data?: { message?: string } } }
  return err?.response?.data?.message || fallback
}

async function fetchNormalizedUserPage(params: {
  selectedRole: UserRole
  statusFilter: string
  debouncedSearchQuery: string
  page: number
  size: number
}) {
  const filterStatus =
    params.statusFilter !== "ALL" ? (params.statusFilter as AccountStatus) : undefined
  const filterKeyword = params.debouncedSearchQuery.trim() || undefined
  const response = await userManagementApi.listUsers({
    role: params.selectedRole,
    status: filterStatus,
    keyword: filterKeyword,
    page: params.page,
    size: params.size,
  })
  return normalizeUserPage(response.data, params.selectedRole, params.size)
}

function UserManagementUnauthorizedView({ effectiveRole }: { effectiveRole: UserRole }) {
  const { t } = useTranslation("management")

  return (
    <Page>
      <PageBody className="items-center justify-center text-center">
        <div className="flex flex-col items-center max-w-lg">
          <div className="p-5 rounded-2xl bg-danger-50 text-danger-600 border border-danger-200/80 shadow-xs mb-5">
            <ShieldAlert className="w-12 h-12 stroke-[2.2]" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            {t("users.page.unauthorized.title")}
          </h2>
          <p className="text-sm font-medium text-slate-500 mt-2 leading-relaxed">
            <Trans
              t={t}
              i18nKey="users.page.unauthorized.body"
              values={{ role: effectiveRole }}
              components={{
                module: <strong className="text-slate-800" />,
                admin: <strong className="text-primary-600" />,
                superAdmin: <strong className="text-warning-600" />,
                role: <strong className="text-slate-900" />,
              }}
            />
          </p>
          <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200 w-full text-xs font-bold text-slate-600 flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 text-warning-500" />
            <span>{t("users.page.unauthorized.hint")}</span>
          </div>
        </div>
      </PageBody>
    </Page>
  )
}

function UserManagementModals({
  targetUser,
  selectedRole,
  effectiveRole,
  actionLoading,
  isFormOpen,
  isDetailOpen,
  isDeleteOpen,
  isFakeRecordOpen,
  careProfileDoctorId,
  onCloseForm,
  onSaveUser,
  onCloseDetail,
  onEditFromDetail,
  onCloseDelete,
  onConfirmDelete,
  onCloseFakeRecord,
  onConfirmFakeRecord,
  onCloseCareProfile,
  onCareProfileSuccess,
}: {
  targetUser: UserItem | null
  selectedRole: UserRole
  effectiveRole: UserRole
  actionLoading: boolean
  isFormOpen: boolean
  isDetailOpen: boolean
  isDeleteOpen: boolean
  isFakeRecordOpen: boolean
  careProfileDoctorId: string | null
  onCloseForm: () => void
  onSaveUser: (payload: UserCreateRequest | UserUpdateRequest) => Promise<void>
  onCloseDetail: () => void
  onEditFromDetail: (user: UserItem) => void
  onCloseDelete: () => void
  onConfirmDelete: () => Promise<void>
  onCloseFakeRecord: () => void
  onConfirmFakeRecord: () => Promise<void>
  onCloseCareProfile: () => void
  onCareProfileSuccess: () => void
}) {
  return (
    <>
      <UserFormModal
        isOpen={isFormOpen}
        onClose={onCloseForm}
        onSave={onSaveUser}
        initialData={targetUser}
        defaultRole={selectedRole}
        loading={actionLoading}
        effectiveRole={effectiveRole}
      />

      <UserDetailDrawer
        isOpen={isDetailOpen}
        onClose={onCloseDetail}
        user={targetUser}
        onEdit={onEditFromDetail}
      />

      <UserDeleteDialog
        isOpen={isDeleteOpen}
        onClose={onCloseDelete}
        onConfirm={onConfirmDelete}
        user={targetUser}
        loading={actionLoading}
      />

      <UserFakeRecordDialog
        isOpen={isFakeRecordOpen}
        onClose={onCloseFakeRecord}
        onConfirm={onConfirmFakeRecord}
        user={targetUser}
        loading={actionLoading}
      />

      <DoctorCareProfileDialog
        open={Boolean(careProfileDoctorId)}
        onOpenChange={(open) => {
          if (!open) onCloseCareProfile()
        }}
        doctorId={careProfileDoctorId}
        onSuccess={onCareProfileSuccess}
      />
    </>
  )
}

export default function UserManagementPage() {
  const navigate = useNavigate()
  const { t } = useTranslation("management")
  const { effectiveRole } = useAppShell()

  const isAuthorized =
    effectiveRole === USER_ROLES.SUPER_ADMIN || effectiveRole === USER_ROLES.ADMIN

  const [selectedRole, setSelectedRole] = useState<UserRole>(USER_ROLES.MEMBER)
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(10)
  const [searchQuery, setSearchQuery] = useState("")
  const debouncedSearchQuery = useDebounce(searchQuery, 400)

  const [rawUsers, setRawUsers] = useState<UserItem[]>([])
  const [totalElements, setTotalElements] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [statusAlert, setStatusAlert] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const [targetUser, setTargetUser] = useState<UserItem | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isFakeRecordOpen, setIsFakeRecordOpen] = useState(false)
  const [careProfileDoctorId, setCareProfileDoctorId] = useState<string | null>(null)

  const fetchUsers = useCallback(async () => {
    if (!isAuthorized) return
    try {
      const { userList, total, pages } = await fetchNormalizedUserPage({
        selectedRole,
        statusFilter,
        debouncedSearchQuery,
        page,
        size,
      })
      setRawUsers(userList)
      setTotalElements(total)
      setTotalPages(pages)
    } catch (error: unknown) {
      console.error("Failed to fetch user list:", error)
      setRawUsers([])
      setTotalElements(0)
      setTotalPages(1)
      setStatusAlert({
        type: "error",
        text: extractApiErrorMessage(error, i18n.t("management:users.page.alerts.loadFailed")),
      })
    } finally {
      setLoading(false)
    }
  }, [selectedRole, statusFilter, debouncedSearchQuery, page, size, isAuthorized])

  useEffect(() => {
    if (!isAuthorized) return
    let isMounted = true
    fetchNormalizedUserPage({ selectedRole, statusFilter, debouncedSearchQuery, page, size })
      .then(({ userList, total, pages }) => {
        if (!isMounted) return
        setRawUsers(userList)
        setTotalElements(total)
        setTotalPages(pages)
      })
      .catch((error: unknown) => {
        if (!isMounted) return
        console.error("Failed to fetch user list:", error)
        setRawUsers([])
        setTotalElements(0)
        setTotalPages(1)
        setStatusAlert({
          type: "error",
          text: extractApiErrorMessage(error, i18n.t("management:users.page.alerts.loadFailed")),
        })
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [selectedRole, statusFilter, debouncedSearchQuery, page, size, isAuthorized])

  const handleSelectRole = (role: UserRole) => {
    if (role === selectedRole) return
    setLoading(true)
    setSelectedRole(role)
    setPage(1)
    setSearchQuery("")
    setStatusFilter("ALL")
    setStatusAlert(null)
  }

  const handleSaveUser = async (payload: UserCreateRequest | UserUpdateRequest) => {
    setActionLoading(true)
    setStatusAlert(null)
    try {
      if (targetUser) {
        await userManagementApi.updateUser(targetUser.id, payload as UserUpdateRequest)
        setStatusAlert({
          type: "success",
          text: t("users.page.alerts.updated", { name: targetUser.displayName || targetUser.email }),
        })
      } else {
        const created = await userManagementApi.createUser(payload as UserCreateRequest)
        setStatusAlert({
          type: "success",
          text: t("users.page.alerts.created", {
            name: created.data?.displayName || (payload as UserCreateRequest).email,
          }),
        })
      }
      setIsFormOpen(false)
      await fetchUsers()
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!targetUser) return
    setActionLoading(true)
    setStatusAlert(null)
    try {
      await userManagementApi.deleteUser(targetUser.id)
      setStatusAlert({
        type: "success",
        text: t("users.page.alerts.deleted", { id: targetUser.id, email: targetUser.email }),
      })
      setIsDeleteOpen(false)
      await fetchUsers()
    } catch (error: unknown) {
      setStatusAlert({
        type: "error",
        text: extractApiErrorMessage(error, t("users.page.alerts.deleteFailed")),
      })
      setIsDeleteOpen(false)
    } finally {
      setActionLoading(false)
    }
  }

  const handleFakeRecordConfirm = async () => {
    if (!targetUser) return
    setActionLoading(true)
    setStatusAlert(null)
    try {
      await userManagementApi.createFakeHealthRecord({ memberId: targetUser.id })
      setStatusAlert({
        type: "success",
        text: t("users.page.alerts.fakeRecordCreated", {
          name: targetUser.displayName || targetUser.email,
        }),
      })
      setIsFakeRecordOpen(false)
    } catch (error: unknown) {
      setStatusAlert({
        type: "error",
        text: extractApiErrorMessage(error, t("users.page.alerts.fakeRecordFailed")),
      })
      setIsFakeRecordOpen(false)
    } finally {
      setActionLoading(false)
    }
  }

  if (!isAuthorized) {
    return <UserManagementUnauthorizedView effectiveRole={effectiveRole} />
  }

  const roleLabelKey = ROLE_DISPLAY_LABEL_KEYS[selectedRole]
  const currentRoleLabel = roleLabelKey ? t(roleLabelKey) : String(selectedRole)

  return (
    <Page>
      <PageHeader
        title={t("users.page.title")}
        description={t("users.page.description")}
        actions={
          <Button
            onClick={() => {
              setTargetUser(null)
              setIsFormOpen(true)
            }}
            disabled={loading}
            className="h-10 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-extrabold text-xs px-4.5 shadow-sm shadow-primary-500/25 flex items-center gap-2 transition-transform active:scale-95 cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4 stroke-[3]" />
            <span>{t("users.page.addAccount")}</span>
          </Button>
        }
      />

      <PageBody>
        <LifestyleStripBanner
          art="communityRun"
          tone="primary"
          eyebrow={t("common:lifestyle.banners.adminUsers.eyebrow")}
          title={t("common:lifestyle.banners.adminUsers.title")}
          description={t("common:lifestyle.banners.adminUsers.description")}
        />

        <UserRoleTabs
          selectedRole={selectedRole}
          onSelectRole={handleSelectRole}
          loading={loading}
          effectiveRole={effectiveRole}
        />

        <UserStatusAlert alert={statusAlert} onDismiss={() => setStatusAlert(null)} />

        <section aria-label={t("users.page.tableAria")} className="space-y-4">
          <UserTableHeader
            searchQuery={searchQuery}
            onSearchChange={(val) => {
              setSearchQuery(val)
              setPage(1)
            }}
            statusFilter={statusFilter}
            onStatusFilterChange={(val) => {
              setStatusFilter(val)
              setPage(1)
            }}
            totalElements={totalElements}
            currentRoleLabel={currentRoleLabel}
          />

          <UserTable
            users={rawUsers}
            loading={loading}
            page={page}
            size={size}
            totalElements={totalElements}
            totalPages={totalPages}
            onPageChange={setPage}
            onSizeChange={(s) => {
              setSize(s)
              setPage(1)
            }}
            onView={(u) => {
              setTargetUser(u)
              setIsDetailOpen(true)
            }}
            onEdit={(u) => {
              setTargetUser(u)
              setIsFormOpen(true)
            }}
            onDelete={(u) => {
              setTargetUser(u)
              setIsDeleteOpen(true)
            }}
            onFakeRecord={(u) => {
              setTargetUser(u)
              setIsFakeRecordOpen(true)
            }}
            onManageCareProfile={(u) => setCareProfileDoctorId(String(u.id))}
            onMemberDetail={(u) => navigate(`/app/management/users/${u.id}`)}
          />
        </section>

        <UserManagementModals
          targetUser={targetUser}
          selectedRole={selectedRole}
          effectiveRole={effectiveRole}
          actionLoading={actionLoading}
          isFormOpen={isFormOpen}
          isDetailOpen={isDetailOpen}
          isDeleteOpen={isDeleteOpen}
          isFakeRecordOpen={isFakeRecordOpen}
          careProfileDoctorId={careProfileDoctorId}
          onCloseForm={() => setIsFormOpen(false)}
          onSaveUser={handleSaveUser}
          onCloseDetail={() => setIsDetailOpen(false)}
          onEditFromDetail={(u) => {
            setIsDetailOpen(false)
            setTargetUser(u)
            setIsFormOpen(true)
          }}
          onCloseDelete={() => setIsDeleteOpen(false)}
          onConfirmDelete={handleDeleteConfirm}
          onCloseFakeRecord={() => setIsFakeRecordOpen(false)}
          onConfirmFakeRecord={handleFakeRecordConfirm}
          onCloseCareProfile={() => setCareProfileDoctorId(null)}
          onCareProfileSuccess={() => {
            setStatusAlert({
              type: "success",
              text: t("users.page.alerts.careProfileUpdated"),
            })
          }}
        />
      </PageBody>
    </Page>
  )
}
