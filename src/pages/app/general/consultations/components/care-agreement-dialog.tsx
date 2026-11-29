import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { Shield } from "lucide-react"

import { useToast } from "@/hooks/use-toast"
import { consultationApi } from "@/services"
import type { CareServiceAgreementResponse } from "@/types/consultation"
import { AgreementDialogView } from "./agreement-dialog-view"

interface CareAgreementDialogProps {
  requestId: string | number | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onAgreementAccepted: () => void
}

function readApiErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as { response?: { data?: { message?: string } } }
  return apiErr?.response?.data?.message || fallback
}

export function CareAgreementDialog({
  requestId,
  open,
  onOpenChange,
  onAgreementAccepted,
}: CareAgreementDialogProps) {
  const { t } = useTranslation("consultation")
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [agreement, setAgreement] = useState<CareServiceAgreementResponse | null>(null)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [prevOpenKey, setPrevOpenKey] = useState(`${open}-${requestId ?? ""}`)

  const currentOpenKey = `${open}-${requestId ?? ""}`
  if (currentOpenKey !== prevOpenKey) {
    setPrevOpenKey(currentOpenKey)
    setAcceptedTerms(false)
    if (!open || !requestId) {
      setAgreement(null)
    }
  }

  useEffect(() => {
    if (!open || !requestId) return
    let cancelled = false
    setLoading(true)
    consultationApi
      .getAgreement(requestId)
      .then((res) => {
        if (!cancelled) setAgreement(res.data)
      })
      .catch((err) => {
        if (cancelled) return
        toast({
          variant: "destructive",
          title: t("careAgreementDialog.toast.loadErrorTitle"),
          description: readApiErrorMessage(err, t("careAgreementDialog.toast.loadErrorDescription")),
        })
        onOpenChange(false)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, requestId, toast, onOpenChange, t])

  const handleAccept = async () => {
    if (!requestId || !agreement || !acceptedTerms) return
    const agreementId = agreement.id || agreement.agreementId
    if (!agreementId) return

    setSubmitting(true)
    try {
      await consultationApi.acceptAgreement(requestId, { agreementId, accepted: true })
      toast({
        title: t("careAgreementDialog.toast.acceptSuccessTitle"),
        description: t("careAgreementDialog.toast.acceptSuccessDescription"),
      })
      onOpenChange(false)
      onAgreementAccepted()
    } catch (err: unknown) {
      toast({
        variant: "destructive",
        title: t("careAgreementDialog.toast.acceptErrorTitle"),
        description: readApiErrorMessage(err, t("careAgreementDialog.toast.acceptErrorDescription")),
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AgreementDialogView
      open={open}
      onOpenChange={onOpenChange}
      headerIcon={<Shield className="w-5 h-5" />}
      i18nPrefix="careAgreementDialog"
      checkboxId="accept-terms"
      referenceId={requestId}
      agreement={agreement}
      loading={loading}
      submitting={submitting}
      acceptedTerms={acceptedTerms}
      onAcceptedTermsChange={setAcceptedTerms}
      onAccept={handleAccept}
    />
  )
}
