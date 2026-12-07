import { Download, ImageIcon, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { useAttachmentDownload, useAttachmentPreview } from "../../hooks/use-chat-attachment"
import type { ConsultationMessageItem } from "@/types/consultation"

function AttachmentImage({ preview, name }: { preview: ReturnType<typeof useAttachmentPreview>; name: string }) {
  const { t } = useTranslation("consultation")
  if (preview.loading) return <div role="status" className="flex h-32 items-center justify-center gap-2 rounded bg-black/5">
    <Loader2 className="h-5 w-5 animate-spin" />{t("chat.bubble.loading")}</div>
  if (!preview.imageUrl) return null
  return <a href={preview.imageUrl} target="_blank" rel="noreferrer" aria-label={t("chat.bubble.loadImage")}>
    <img src={preview.imageUrl} alt={name} className="max-h-80 max-w-full rounded object-contain" />
  </a>
}

export function ChatAttachment({ message }: { message: ConsultationMessageItem }) {
  const { t } = useTranslation("consultation")
  const preview = useAttachmentPreview(message)
  const { loading, error, download } = useAttachmentDownload(message, preview.blob)
  const name = message.attachmentName || t("chat.bubble.viewAttachment")
  return <div className="mt-2 space-y-2 rounded-lg border border-current/20 p-2 text-sm">
    <AttachmentImage preview={preview} name={name} />
    <p className="break-all font-medium">{name}</p>
    {message.attachmentSize != null && <p className="text-xs opacity-80">{(message.attachmentSize / 1024).toFixed(0)} KB</p>}
    <div className="flex flex-wrap gap-3">
      {preview.failed && <button type="button" disabled={loading} onClick={preview.retry} className="inline-flex items-center gap-1 underline disabled:opacity-50">
        <ImageIcon className="h-4 w-4" />{t("chat.bubble.loadImage")}</button>}
      <button type="button" disabled={loading || preview.loading} onClick={() => void download()} className="inline-flex items-center gap-1 underline disabled:opacity-50">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        {loading ? t("chat.bubble.loading") : t("chat.bubble.download")}</button>
    </div>
    {(error || preview.failed) && <p role="alert">{t("chat.bubble.loadFailed")}</p>}
  </div>
}
