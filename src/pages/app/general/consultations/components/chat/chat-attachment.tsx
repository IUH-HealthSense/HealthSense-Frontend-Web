import { useEffect, useRef, useState } from "react"
import { Download, ImageIcon, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { consultationApi } from "@/services/consultation.service"
import type { ConsultationMessageItem } from "@/types/consultation"

export function ChatAttachment({ message }: { message: ConsultationMessageItem }) {
  const { t } = useTranslation("consultation")
  const [previewAttempt, setPreviewAttempt] = useState(0)
  const [preview, setPreview] = useState<{ attempt: number; url?: string; blob?: Blob; failed?: boolean }>({ attempt: -1 })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const locked = useRef(false)
  const isImage = message.type === "IMAGE" && /^(image\/(jpeg|png|gif|webp))$/.test(message.attachmentContentType ?? "")
  const imageUrl = preview.attempt === previewAttempt ? preview.url : undefined
  const previewFailed = preview.attempt === previewAttempt && preview.failed
  const previewLoading = isImage && !imageUrl && !previewFailed
  useEffect(() => {
    if (!isImage) return
    const request = new AbortController()
    let url: string | undefined
    void consultationApi.downloadAttachment(message.sessionId, message.id, request.signal)
      .then((blob) => {
        if (request.signal.aborted) return
        url = URL.createObjectURL(blob)
        setPreview({ attempt: previewAttempt, url, blob })
      })
      .catch(() => {
        if (!request.signal.aborted) setPreview({ attempt: previewAttempt, failed: true })
      })
    return () => {
      request.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [isImage, message.sessionId, message.id, previewAttempt])
  useEffect(() => () => controller.current?.abort(), [])

  const download = async () => {
    if (locked.current) return
    locked.current = true
    const request = new AbortController()
    controller.current = request
    setLoading(true)
    setError(false)
    try {
      const blob = preview.blob ?? await consultationApi.downloadAttachment(message.sessionId, message.id, request.signal)
      if (request.signal.aborted) return
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = message.attachmentName || "attachment"
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      if (!request.signal.aborted) setError(true)
    } finally {
      locked.current = false
      if (!request.signal.aborted) setLoading(false)
    }
  }

  return <div className="mt-2 space-y-2 rounded-lg border border-current/20 p-2 text-sm">
    {previewLoading && <div role="status" className="flex h-32 items-center justify-center gap-2 rounded bg-black/5">
      <Loader2 className="h-5 w-5 animate-spin" />{t("chat.bubble.loading")}</div>}
    {imageUrl && <a href={imageUrl} target="_blank" rel="noreferrer" aria-label={t("chat.bubble.loadImage")}>
      <img src={imageUrl} alt={message.attachmentName || ""} className="max-h-80 max-w-full rounded object-contain" />
    </a>}
    <p className="break-all font-medium">{message.attachmentName || t("chat.bubble.viewAttachment")}</p>
    {message.attachmentSize != null && <p className="text-xs opacity-80">{(message.attachmentSize / 1024).toFixed(0)} KB</p>}
    <div className="flex flex-wrap gap-3">
      {previewFailed && <button type="button" disabled={loading} onClick={() => setPreviewAttempt((attempt) => attempt + 1)} className="inline-flex items-center gap-1 underline disabled:opacity-50">
        <ImageIcon className="h-4 w-4" />{t("chat.bubble.loadImage")}</button>}
      <button type="button" disabled={loading || previewLoading} onClick={() => void download()} className="inline-flex items-center gap-1 underline disabled:opacity-50">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {loading ? t("chat.bubble.loading") : t("chat.bubble.download")}</button>
    </div>
    {(error || previewFailed) && <p role="alert">{t("chat.bubble.loadFailed")}</p>}
  </div>
}
