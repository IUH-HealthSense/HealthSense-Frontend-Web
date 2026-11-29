import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { RefreshCw } from "lucide-react"

import { useToast } from "@/hooks/use-toast"
import { consultationApi } from "@/services"
import type { CareServiceAgreementResponse } from "@/types/consultation"
import { AgreementDialogView } from "./agreement-dialog-view"

interface RenewalAgreementDialogProps {
  renewalId: string | number | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onAgreementAccepted: () => void
}

function readError(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string }
  return err.response?.data?.message || err.message || fallback
}

export function RenewalAgreementDialog({
  renewalId,
  open,
  onOpenChange,
  onAgreementAccepted,
}: RenewalAgreementDialogProps) {
  const { t } = useTranslation("consultation")
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [agreement, setAgreement] = useState<CareServiceAgreementResponse | null>(null)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [prevOpenKey, setPrevOpenKey] = useState(`${open}-${renewalId ?? ""}`)

  const currentOpenKey = `${open}-${renewalId ?? ""}`
  if (currentOpenKey !== prevOpenKey) {
    setPrevOpenKey(currentOpenKey)
    setAcceptedTerms(false)
    if (!open || !renewalId) {
      setAgreement(null)
    }
  }

  useEffect(() => {
    if (!open || !renewalId) return
    let cancelled = false
    setLoading(true)
    consultationApi
      .getRenewalAgreement(renewalId)
      .then((res) => {
        if (!cancelled) setAgreement(res.data)
      })
      .catch((err) => {
        if (cancelled) return
        toast({
          variant: "destructive",
          title: t("renewalAgreementDialog.toast.loadErrorTitle"),
          description: readError(err, t("renewalAgreementDialog.toast.loadErrorDescription")),
        })
        onOpenChange(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, renewalId, toast, onOpenChange, t])

  const handleAccept = async () => {
    if (!renewalId || !agreement || !acceptedTerms) return
    const agreementId = agreement.id || agreement.agreementId
    if (!agreementId) return

    setSubmitting(true)
    try {
      await consultationApi.acceptRenewalAgreement(renewalId, { agreementId, accepted: true })
      toast({
        title: t("renewalAgreementDialog.toast.acceptSuccessTitle"),
        description: t("renewalAgreementDialog.toast.acceptSuccessDescription"),
      })
      onOpenChange(false)
      onAgreementAccepted()
    } catch (err) {
      toast({
        variant: "destructive",
        title: t("renewalAgreementDialog.toast.acceptErrorTitle"),
        description: readError(err, t("renewalAgreementDialog.toast.acceptErrorDescription")),
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AgreementDialogView
      open={open}
      onOpenChange={onOpenChange}
      headerIcon={<RefreshCw className="w-5 h-5" />}
      i18nPrefix="renewalAgreementDialog"
      checkboxId="accept-renewal-terms"
      referenceId={renewalId}
      agreement={agreement}
      loading={loading}
      submitting={submitting}
      acceptedTerms={acceptedTerms}
      onAcceptedTermsChange={setAcceptedTerms}
      onAccept={handleAccept}
    />
  )
}
