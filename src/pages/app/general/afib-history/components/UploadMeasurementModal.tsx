import { useState, useRef, type ChangeEvent, type FormEvent } from "react"
import { useTranslation } from "react-i18next"
import { UploadCloud, FileText, Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { LIFESTYLE_ART } from "@/components/illustrations/lifestyle-art"
import { useToast } from "@/hooks/use-toast"
import { healthRecordApi } from "@/services"

interface UploadMeasurementModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export function UploadMeasurementModal({ isOpen, onClose, onSuccess }: UploadMeasurementModalProps) {
  const { t } = useTranslation("health")
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.name.toLowerCase().endsWith(".csv") && !file.name.toLowerCase().endsWith(".txt")) {
      setErrorMsg(t("uploadMeasurement.errors.invalidFormat"))
      setSelectedFile(null)
      return
    }

    if (file.size > 20 * 1024 * 1024) {
      setErrorMsg(t("uploadMeasurement.errors.tooLarge"))
      setSelectedFile(null)
      return
    }

    setErrorMsg(null)
    setSelectedFile(file)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedFile) {
      setErrorMsg(t("uploadMeasurement.errors.noFile"))
      return
    }

    setIsUploading(true)
    setErrorMsg(null)

    try {
      await healthRecordApi.uploadDirect(selectedFile)
      toast({
        title: t("uploadMeasurement.success.title"),
        description: t("uploadMeasurement.success.description"),
      })
      onSuccess()
      onClose()
    } catch (err: unknown) {
      const anyErr = err as { message?: string; response?: { data?: { message?: string } } }
      setErrorMsg(anyErr?.response?.data?.message || anyErr?.message || t("uploadMeasurement.errors.uploadFailed"))
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={(nextOpen) => { if (!nextOpen && !isUploading) onClose() }}>
      <DialogContent className="max-w-lg p-0 overflow-hidden gap-0">
        <div className="h-1.5 w-full bg-gradient-brand" aria-hidden="true" />
        <div className="p-6 flex flex-col gap-6">
        {/* Header */}
        <DialogHeader className="border-b border-slate-100 pb-4 text-left">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-primary-50 text-primary-600">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <DialogTitle className="text-lg font-black text-slate-900">
                {t("uploadMeasurement.title")}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {t("uploadMeasurement.subtitle")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-danger-50 border border-danger-200 text-danger-800 text-xs font-bold flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-danger-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* File Dropzone */}
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
              selectedFile
                ? "border-primary-500 bg-primary-50/40"
                : "border-slate-200 hover:border-primary-400 bg-slate-50/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={handleFileChange}
              disabled={isUploading}
            />

            {selectedFile ? (
              <div className="flex flex-col items-center gap-2 text-primary-600">
                <FileText className="w-12 h-12" />
                <span className="font-extrabold text-sm text-slate-900">
                  {selectedFile.name}
                </span>
                <span className="text-xs text-slate-500">
                  {t("uploadMeasurement.selectedHint", { size: (selectedFile.size / 1024).toFixed(1) })}
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 text-slate-400">
                <div className="w-28 overflow-hidden rounded-2xl border border-primary-100 bg-white p-1 shadow-xs">
                  <img
                    src={LIFESTYLE_ART.familyCycling}
                    alt=""
                    aria-hidden="true"
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {t("uploadMeasurement.dropzone")}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {t("uploadMeasurement.supportedFormats")}
                  </p>
                </div>
              </div>
            )}
          </button>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isUploading}
              onClick={onClose}
              className="h-10 rounded-xl border-slate-200 text-xs font-bold"
            >
              {t("common:actions.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={isUploading || !selectedFile}
              className="h-10 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-extrabold text-xs px-6 shadow-md shadow-primary-500/20 flex items-center gap-2"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t("uploadMeasurement.uploading")}</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  <span>{t("uploadMeasurement.submit")}</span>
                </>
              )}
            </Button>
          </div>
        </form>
        </div>
      </DialogContent>
    </Dialog>
  )
}
