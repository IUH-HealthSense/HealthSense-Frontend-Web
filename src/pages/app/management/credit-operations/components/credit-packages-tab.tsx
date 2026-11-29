import { useCallback, useEffect, useRef, useState } from "react"
import {
  Edit2,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import { parseApiError } from "@/lib/errorHandler"
import { creditsApi } from "@/services/credits.service"
import { CREDIT_PACKAGE_STATUS_CONFIG, formatVnd } from "@/constants/credits"
import type {
  AdminCreditPackage,
  CreateAdminCreditPackageRequest,
  CreditPackageStatus,
  UpdateAdminCreditPackageRequest,
} from "@/types/credits"
import { Trans, useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"
import { formatAdminCreditDate } from "./credit-admin-helpers"

interface EditPackageFormState {
  name: string
  description: string
  creditQuantity: number
  priceVnd: number
  status: CreditPackageStatus
}

interface ValidationErrorKeys {
  titleKey: string
  descriptionKey: string
}

const INITIAL_CREATE_FORM: CreateAdminCreditPackageRequest = {
  code: "",
  name: "",
  description: "",
  creditQuantity: 5,
  priceVnd: 250000,
}

const INITIAL_EDIT_FORM: EditPackageFormState = {
  name: "",
  description: "",
  creditQuantity: 1,
  priceVnd: 50000,
  status: "INACTIVE",
}

const CODE_PATTERN = /^[A-Z0-9_-]{2,80}$/

function filterCreditPackages(
  packages: AdminCreditPackage[],
  statusFilter: string,
  searchQuery: string
): AdminCreditPackage[] {
  const normalizedQuery = searchQuery.toLowerCase().trim()
  return packages.filter((pkg) => {
    if (statusFilter !== "ALL" && pkg.status !== statusFilter) {
      return false
    }
    if (!normalizedQuery) return true
    return (
      pkg.name.toLowerCase().includes(normalizedQuery) ||
      pkg.code.toLowerCase().includes(normalizedQuery) ||
      Boolean(pkg.description?.toLowerCase().includes(normalizedQuery))
    )
  })
}

function validateSharedPackageFields(
  name: string,
  creditQuantity: number,
  priceVnd: number
): ValidationErrorKeys | null {
  const trimmedName = name.trim()
  if (!trimmedName || trimmedName.length > 160) {
    return {
      titleKey: "admin.packages.validation.nameTitle",
      descriptionKey: "admin.packages.validation.nameDescription",
    }
  }
  if (creditQuantity <= 0) {
    return {
      titleKey: "admin.packages.validation.creditsTitle",
      descriptionKey: "admin.packages.validation.creditsDescription",
    }
  }
  if (priceVnd <= 0) {
    return {
      titleKey: "admin.packages.validation.priceTitle",
      descriptionKey: "admin.packages.validation.priceDescription",
    }
  }
  return null
}

function validateCreatePackageForm(
  form: CreateAdminCreditPackageRequest
): ValidationErrorKeys | null {
  if (!CODE_PATTERN.test(form.code.trim())) {
    return {
      titleKey: "admin.packages.validation.codeTitle",
      descriptionKey: "admin.packages.validation.codeDescription",
    }
  }
  return validateSharedPackageFields(form.name, form.creditQuantity, form.priceVnd)
}

function isPackageConflictError(err: unknown): boolean {
  const apiErr = err as {
    response?: { status?: number; data?: { code?: number | string; errorCode?: number | string } }
  }
  const status = apiErr?.response?.status
  const code = apiErr?.response?.data?.code || apiErr?.response?.data?.errorCode
  return status === 409 || code === 4110
}

function CreditPackagesToolbar({
  filteredCount,
  activeCount,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  loading,
  onRefresh,
  onOpenCreate,
}: {
  filteredCount: number
  activeCount: number
  searchQuery: string
  onSearchChange: (val: string) => void
  statusFilter: string
  onStatusFilterChange: (val: string) => void
  loading: boolean
  onRefresh: () => void
  onOpenCreate: () => void
}) {
  const { t } = useTranslation("credits")

  return (
    <CardHeader className="pb-4 border-b">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <CardTitle className="text-lg font-bold">{t("admin.packages.title")}</CardTitle>
          <CardDescription className="text-xs mt-0.5">
            {t("admin.packages.summary", { total: filteredCount, active: activeCount })}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={t("admin.packages.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 h-9 rounded-xl text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
            <Select value={statusFilter} onValueChange={onStatusFilterChange}>
              <SelectTrigger className="w-[145px] h-9 rounded-xl text-xs">
                <SelectValue placeholder={t("admin.memberSummary.statusPlaceholder")} />
              </SelectTrigger>
              <SelectContent className="rounded-xl text-xs">
                <SelectItem value="ALL">{t("filters.allStatuses")}</SelectItem>
                <SelectItem value="ACTIVE">{t("packageStatus.active")}</SelectItem>
                <SelectItem value="INACTIVE">{t("admin.packages.hidden")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-xl h-9 text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("shared.refresh")}
          </Button>

          <Button
            size="sm"
            onClick={onOpenCreate}
            className="rounded-xl h-9 text-xs gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            {t("admin.packages.create")}
          </Button>
        </div>
      </div>
    </CardHeader>
  )
}

function CreditPackageRow({
  pkg,
  onEdit,
}: {
  pkg: AdminCreditPackage
  onEdit: (pkg: AdminCreditPackage) => void
}) {
  const { t } = useTranslation("credits")
  const statusConfig = CREDIT_PACKAGE_STATUS_CONFIG[pkg.status]

  return (
    <TableRow className="hover:bg-muted/20">
      <TableCell className="font-mono text-xs font-semibold text-primary">
        {pkg.code}
      </TableCell>
      <TableCell>
        <div className="font-medium text-sm text-foreground">{pkg.name}</div>
        {pkg.description && (
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
            {pkg.description}
          </p>
        )}
      </TableCell>
      <TableCell className="text-center">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold text-xs">
          {t("quantity.credits", { count: pkg.creditQuantity, value: pkg.creditQuantity })}
        </span>
      </TableCell>
      <TableCell className="text-right font-mono font-semibold text-sm">
        {formatVnd(pkg.priceVnd)}
      </TableCell>
      <TableCell className="text-center">
        <Badge variant="outline" className={`text-xs font-medium ${statusConfig.className}`}>
          {statusConfig.label}
        </Badge>
      </TableCell>
      <TableCell className="text-center font-mono text-xs text-muted-foreground">
        v{pkg.version}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {formatAdminCreditDate(pkg.updatedAt || pkg.createdAt)}
      </TableCell>
      <TableCell className="text-right">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onEdit(pkg)}
          className="h-8 px-2 text-xs gap-1 hover:text-primary rounded-lg"
        >
          <Edit2 className="w-3.5 h-3.5" />
          {t("admin.packages.edit")}
        </Button>
      </TableCell>
    </TableRow>
  )
}

function CreditPackagesTable({
  loading,
  totalPackagesCount,
  filteredPackages,
  onEdit,
}: {
  loading: boolean
  totalPackagesCount: number
  filteredPackages: AdminCreditPackage[]
  onEdit: (pkg: AdminCreditPackage) => void
}) {
  const { t } = useTranslation("credits")

  return (
    <CardContent className="p-0">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="w-[140px] font-semibold text-xs">{t("admin.packages.columns.code")}</TableHead>
              <TableHead className="min-w-[180px] font-semibold text-xs">{t("admin.packages.columns.name")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.packages.columns.credits")}</TableHead>
              <TableHead className="font-semibold text-xs text-right">{t("admin.packages.columns.price")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.packages.columns.status")}</TableHead>
              <TableHead className="font-semibold text-xs text-center">{t("admin.packages.columns.version")}</TableHead>
              <TableHead className="font-semibold text-xs">{t("admin.packages.columns.updatedAt")}</TableHead>
              <TableHead className="w-[90px] text-right font-semibold text-xs">{t("admin.packages.columns.actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && totalPackagesCount === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-36 text-center text-muted-foreground text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-primary" />
                  {t("admin.packages.loading")}
                </TableCell>
              </TableRow>
            ) : filteredPackages.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-36 text-center text-muted-foreground text-xs">
                  {t("admin.packages.empty")}
                </TableCell>
              </TableRow>
            ) : (
              filteredPackages.map((pkg) => (
                <CreditPackageRow key={pkg.id} pkg={pkg} onEdit={onEdit} />
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </CardContent>
  )
}

function PackagePricingFields({
  creditsInputId,
  priceInputId,
  creditsLabel,
  creditQuantity,
  priceVnd,
  onCreditsChange,
  onPriceChange,
}: {
  creditsInputId: string
  priceInputId: string
  creditsLabel: string
  creditQuantity: number
  priceVnd: number
  onCreditsChange: (val: number) => void
  onPriceChange: (val: number) => void
}) {
  const { t } = useTranslation("credits")

  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label htmlFor={creditsInputId} className="text-xs font-semibold">
          {creditsLabel} <span className="text-destructive">*</span>
        </Label>
        <Input
          id={creditsInputId}
          type="number"
          min={1}
          value={creditQuantity}
          onChange={(e) => onCreditsChange(Math.max(1, parseInt(e.target.value, 10) || 1))}
          required
          className="rounded-xl text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={priceInputId} className="text-xs font-semibold">
          {t("admin.packages.form.price")} <span className="text-destructive">*</span>
        </Label>
        <Input
          id={priceInputId}
          type="number"
          min={1000}
          step={1000}
          value={priceVnd}
          onChange={(e) => onPriceChange(Math.max(0, parseInt(e.target.value, 10) || 0))}
          required
          className="rounded-xl text-xs"
        />
      </div>
    </div>
  )
}

function CreateCreditPackageDialog({
  open,
  onOpenChange,
  form,
  onFormChange,
  submitting,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  form: CreateAdminCreditPackageRequest
  onFormChange: (next: CreateAdminCreditPackageRequest) => void
  submitting: boolean
  onSubmit: (e: React.FormEvent) => void
}) {
  const { t } = useTranslation("credits")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-2xl">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="w-5 h-5" />
              <DialogTitle className="text-lg font-bold">{t("admin.packages.createDialog.title")}</DialogTitle>
            </div>
            <DialogDescription className="text-xs">
              <Trans t={t} i18nKey="admin.packages.createDialog.description" components={{ strong: <strong /> }} />
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="code" className="text-xs font-semibold">
                {t("admin.packages.form.code")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="code"
                placeholder={t("admin.packages.form.codePlaceholder")}
                value={form.code}
                onChange={(e) => onFormChange({ ...form, code: e.target.value.toUpperCase() })}
                required
                className="rounded-xl font-mono uppercase text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                {t("admin.packages.form.codeHint")}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold">
                {t("admin.packages.form.name")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="name"
                placeholder={t("admin.packages.form.namePlaceholder")}
                value={form.name}
                onChange={(e) => onFormChange({ ...form, name: e.target.value })}
                required
                maxLength={160}
                className="rounded-xl text-xs"
              />
            </div>

            <PackagePricingFields
              creditsInputId="creditQuantity"
              priceInputId="priceVnd"
              creditsLabel={t("admin.packages.form.creditsCreate")}
              creditQuantity={form.creditQuantity}
              priceVnd={form.priceVnd}
              onCreditsChange={(creditQuantity) => onFormChange({ ...form, creditQuantity })}
              onPriceChange={(priceVnd) => onFormChange({ ...form, priceVnd })}
            />

            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-xs font-semibold">
                {t("admin.packages.form.description")}
              </Label>
              <Textarea
                id="description"
                placeholder={t("admin.packages.form.descriptionPlaceholder")}
                value={form.description}
                onChange={(e) => onFormChange({ ...form, description: e.target.value })}
                rows={3}
                maxLength={1000}
                className="rounded-xl resize-none text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
              className="rounded-xl"
            >
              {t("admin.packages.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl gap-2 font-semibold shadow-xs"
            >
              {submitting ? t("admin.packages.createDialog.submitting") : t("admin.packages.createDialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditCreditPackageDialog({
  editingPackage,
  onClose,
  form,
  onFormChange,
  submitting,
  onSubmit,
}: {
  editingPackage: AdminCreditPackage | null
  onClose: () => void
  form: EditPackageFormState
  onFormChange: (next: EditPackageFormState) => void
  submitting: boolean
  onSubmit: (e: React.FormEvent) => void
}) {
  const { t } = useTranslation("credits")

  return (
    <Dialog open={Boolean(editingPackage)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[500px] rounded-2xl">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <div className="flex items-center gap-2 text-primary">
              <Edit2 className="w-5 h-5" />
              <DialogTitle className="text-lg font-bold">{t("admin.packages.editDialog.title")}</DialogTitle>
            </div>
            <DialogDescription className="text-xs">
              {t("admin.packages.editDialog.description", {
                code: editingPackage?.code,
                version: editingPackage?.version,
              })}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">{t("admin.packages.form.code")}</Label>
              <Input
                value={editingPackage?.code || ""}
                disabled
                className="rounded-xl font-mono uppercase bg-muted/50 text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                {t("admin.packages.form.codeLocked")}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-name" className="text-xs font-semibold">
                {t("admin.packages.form.name")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="edit-name"
                value={form.name}
                onChange={(e) => onFormChange({ ...form, name: e.target.value })}
                required
                maxLength={160}
                className="rounded-xl text-xs"
              />
            </div>

            <PackagePricingFields
              creditsInputId="edit-creditQuantity"
              priceInputId="edit-priceVnd"
              creditsLabel={t("admin.packages.form.creditsEdit")}
              creditQuantity={form.creditQuantity}
              priceVnd={form.priceVnd}
              onCreditsChange={(creditQuantity) => onFormChange({ ...form, creditQuantity })}
              onPriceChange={(priceVnd) => onFormChange({ ...form, priceVnd })}
            />

            <div className="space-y-1.5">
              <Label htmlFor="edit-status" className="text-xs font-semibold">
                {t("admin.packages.form.status")} <span className="text-destructive">*</span>
              </Label>
              <Select
                value={form.status}
                onValueChange={(val: CreditPackageStatus) => onFormChange({ ...form, status: val })}
              >
                <SelectTrigger id="edit-status" className="rounded-xl text-xs">
                  <SelectValue placeholder={t("admin.packages.form.statusPlaceholder")} />
                </SelectTrigger>
                <SelectContent className="rounded-xl text-xs">
                  <SelectItem value="ACTIVE">{t("admin.packages.form.statusActive")}</SelectItem>
                  <SelectItem value="INACTIVE">{t("admin.packages.form.statusInactive")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-description" className="text-xs font-semibold">
                {t("admin.packages.form.description")}
              </Label>
              <Textarea
                id="edit-description"
                value={form.description}
                onChange={(e) => onFormChange({ ...form, description: e.target.value })}
                rows={3}
                maxLength={1000}
                className="rounded-xl resize-none text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl"
            >
              {t("admin.packages.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="rounded-xl gap-2 font-semibold shadow-xs"
            >
              {submitting ? t("admin.packages.editDialog.submitting") : t("admin.packages.editDialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function CreditPackagesTab() {
  const { t } = useTranslation("credits")
  const { toast } = useToast()

  const [packages, setPackages] = useState<AdminCreditPackage[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [searchQuery, setSearchQuery] = useState("")

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createSubmitting, setCreateSubmitting] = useState(false)
  const [createForm, setCreateForm] = useState<CreateAdminCreditPackageRequest>(INITIAL_CREATE_FORM)

  const [editingPackage, setEditingPackage] = useState<AdminCreditPackage | null>(null)
  const [editSubmitting, setEditSubmitting] = useState(false)
  const [editForm, setEditForm] = useState<EditPackageFormState>(INITIAL_EDIT_FORM)

  const createSubmittingRef = useRef(false)
  const editSubmittingRef = useRef(false)

  const loadPackages = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await creditsApi.adminGetPackages()
      setPackages(res.data || [])
    } catch (err) {
      const parsed = parseApiError(err)
      toast({
        variant: "destructive",
        title: i18n.t("credits:admin.packages.toast.loadErrorTitle"),
        description: parsed.userMessage || i18n.t("credits:data.errors.packages"),
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void loadPackages()
  }, [loadPackages])

  const filteredPackages = filterCreditPackages(packages, statusFilter, searchQuery)
  const activeCount = packages.filter((p) => p.status === "ACTIVE").length

  const showValidationToast = (err: ValidationErrorKeys) => {
    toast({ variant: "destructive", title: t(err.titleKey), description: t(err.descriptionKey) })
  }

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (createSubmittingRef.current) return

    const validationError = validateCreatePackageForm(createForm)
    if (validationError) {
      showValidationToast(validationError)
      return
    }

    createSubmittingRef.current = true
    setCreateSubmitting(true)
    try {
      await creditsApi.adminCreatePackage({
        code: createForm.code.trim().toUpperCase(),
        name: createForm.name.trim(),
        description: createForm.description?.trim() || undefined,
        creditQuantity: Number(createForm.creditQuantity),
        priceVnd: Number(createForm.priceVnd),
      })
      toast({
        title: t("admin.packages.toast.createdTitle"),
        description: t("admin.packages.toast.createdDescription", { name: createForm.name }),
      })
      setIsCreateOpen(false)
      setCreateForm(INITIAL_CREATE_FORM)
      await loadPackages(true)
    } catch (err) {
      const parsed = parseApiError(err)
      toast({
        variant: "destructive",
        title: t("admin.packages.toast.createFailedTitle"),
        description: parsed.userMessage || t("admin.packages.toast.createFailedDescription"),
      })
    } finally {
      createSubmittingRef.current = false
      setCreateSubmitting(false)
    }
  }

  const handleOpenEdit = (pkg: AdminCreditPackage) => {
    setEditingPackage(pkg)
    setEditForm({
      name: pkg.name,
      description: pkg.description || "",
      creditQuantity: pkg.creditQuantity,
      priceVnd: pkg.priceVnd,
      status: pkg.status,
    })
  }

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPackage || editSubmittingRef.current) return

    const validationError = validateSharedPackageFields(
      editForm.name,
      editForm.creditQuantity,
      editForm.priceVnd
    )
    if (validationError) {
      showValidationToast(validationError)
      return
    }

    editSubmittingRef.current = true
    setEditSubmitting(true)
    try {
      const payload: UpdateAdminCreditPackageRequest = {
        name: editForm.name.trim(),
        description: editForm.description.trim() || undefined,
        creditQuantity: Number(editForm.creditQuantity),
        priceVnd: Number(editForm.priceVnd),
        status: editForm.status,
        version: editingPackage.version,
      }
      await creditsApi.adminUpdatePackage(editingPackage.id, payload)
      toast({
        title: t("admin.packages.toast.updatedTitle"),
        description: t("admin.packages.toast.updatedDescription", { name: editForm.name }),
      })
      setEditingPackage(null)
      await loadPackages(true)
    } catch (err: unknown) {
      if (isPackageConflictError(err)) {
        toast({
          variant: "destructive",
          title: t("admin.packages.toast.conflictTitle"),
          description: t("admin.packages.toast.conflictDescription"),
        })
        await loadPackages(true)
        setEditingPackage(null)
      } else {
        const parsed = parseApiError(err)
        toast({
          variant: "destructive",
          title: t("admin.packages.toast.updateFailedTitle"),
          description: parsed.userMessage || t("admin.packages.toast.updateFailedDescription"),
        })
      }
    } finally {
      editSubmittingRef.current = false
      setEditSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border shadow-xs">
        <CreditPackagesToolbar
          filteredCount={filteredPackages.length}
          activeCount={activeCount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          loading={loading}
          onRefresh={() => void loadPackages()}
          onOpenCreate={() => setIsCreateOpen(true)}
        />
        <CreditPackagesTable
          loading={loading}
          totalPackagesCount={packages.length}
          filteredPackages={filteredPackages}
          onEdit={handleOpenEdit}
        />
      </Card>

      <CreateCreditPackageDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        form={createForm}
        onFormChange={setCreateForm}
        submitting={createSubmitting}
        onSubmit={handleCreateSubmit}
      />

      <EditCreditPackageDialog
        editingPackage={editingPackage}
        onClose={() => setEditingPackage(null)}
        form={editForm}
        onFormChange={setEditForm}
        submitting={editSubmitting}
        onSubmit={handleEditSubmit}
      />
    </div>
  )
}
