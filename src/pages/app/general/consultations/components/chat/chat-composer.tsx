import { useCallback, type FormEvent, type KeyboardEvent, useEffect, useRef, useState, memo } from "react"
import { Send, Paperclip, X, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import axios from "axios"
import { consultationApi } from "@/services/consultation.service"
import type { ConsultationMessageItem } from "@/types/consultation"

interface ChatComposerProps {
  messageDraft: string
  attachmentUrl: string
  canSend: boolean
  loading: boolean
  readOnlyMode?: boolean
  readOnlyReason?: string
  onMessageChange: (value: string) => void
  onSubmit: (e?: FormEvent<HTMLFormElement>, contentOverride?: string) => Promise<boolean> | void
  sessionId?: string | number
  onFileSent?: (message: ConsultationMessageItem) => void
}

export const ChatComposer = memo(function ChatComposer({
  messageDraft,
  attachmentUrl,
  canSend,
  loading,
  readOnlyMode,
  readOnlyReason,
  onMessageChange,
  onSubmit,
  sessionId,
  onFileSent,
}: ChatComposerProps) {
  const { t } = useTranslation("consultation")
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [localDraft, setLocalDraft] = useState(messageDraft)
  const [prevMessageDraft, setPrevMessageDraft] = useState(messageDraft)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadLock = useRef(false)
  const mounted = useRef(true)
  const [selected, setSelected] = useState<{ file: File; preview?: string; clientId: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [sendingText, setSendingText] = useState(false)
  const [fileError, setFileError] = useState("")
  const busy = loading || uploading || sendingText
  const preview = selected?.preview
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const sendFile = async () => {
    if (!selected || !sessionId || !onFileSent || uploadLock.current || !canSend) return
    uploadLock.current = true
    setUploading(true)
    setFileError("")
    try {
      const response = await consultationApi.sendAttachment(sessionId, selected.file, localDraft.trim(), selected.clientId)
      if (!mounted.current) return
      onFileSent(response.data)
      setSelected(null)
      setLocalDraft("")
      onMessageChange("")
    } catch (error) {
      const detail = axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined
      if (mounted.current) setFileError(detail || t("chat.composer.uploadFailed"))
    } finally {
      uploadLock.current = false
      if (mounted.current) setUploading(false)
    }
  }

  // Synchronize during render when parent resets messageDraft (e.g. after message sent or session switched)
  if (prevMessageDraft !== messageDraft) {
    setPrevMessageDraft(messageDraft)
    setLocalDraft(messageDraft)
  }

  // Auto-resize textarea
  const resizeTextarea = useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`
  }, [])

  useEffect(() => {
    resizeTextarea()
  }, [localDraft, resizeTextarea])

  // Tính lại khi ô nhập đổi độ rộng: lúc mới hiện ô còn hẹp, placeholder xuống dòng làm chiều cao bị kẹt ở mức tối đa
  useEffect(() => {
    const container = textareaRef.current?.parentElement
    if (!container || typeof ResizeObserver === "undefined") return
    let lastWidth = container.clientWidth
    const observer = new ResizeObserver(() => {
      if (container.clientWidth === lastWidth) return
      lastWidth = container.clientWidth
      resizeTextarea()
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [resizeTextarea])

  const submitDraft = async () => {
    if (!canSend || busy || uploadLock.current) return
    if (selected) { await sendFile(); return }
    if (!localDraft.trim() && !attachmentUrl.trim()) return
    uploadLock.current = true
    setSendingText(true)
    try {
      const success = await onSubmit(undefined, localDraft)
      if (success !== false && mounted.current) {
        setLocalDraft("")
        onMessageChange("")
      }
    } finally {
      uploadLock.current = false
      if (mounted.current) setSendingText(false)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      void submitDraft()
    }
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    void submitDraft()
  }

  const hasContent = Boolean(localDraft.trim() || attachmentUrl.trim() || selected)

  if (readOnlyMode) {
    return (
      <div className="flex w-full items-center justify-center border-t border-border bg-muted/30 px-4 py-4">
        <p className="text-sm font-medium text-muted-foreground text-center">
          {readOnlyReason || t("chat.composer.readOnlyDefault")}
        </p>
      </div>
    )
  }

  if (!canSend) {
    return (
      <div className="flex w-full items-center justify-center border-t border-border bg-muted/30 px-4 py-4">
        <p className="text-sm font-medium text-muted-foreground text-center">
          {t("chat.composer.sessionInactive")}
        </p>
      </div>
    )
  }

  return (
    <div className="w-full min-w-0 shrink-0 border-t border-border bg-background px-3 py-2.5 sm:px-6">
      <input ref={fileInputRef} type="file" className="hidden"
        accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.doc,.docx,.xlsx,.zip"
        disabled={busy} onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (!file) return
          if (!file.size || file.size > 10 * 1024 * 1024 || !/\.(jpe?g|png|webp|pdf|txt|csv|docx?|xlsx|zip)$/i.test(file.name)) {
            setFileError(t("chat.composer.invalidFile")); return
          }
          setFileError("")
          const isImage = /\.(jpe?g|png|webp)$/i.test(file.name)
          setSelected({ file, preview: isImage ? URL.createObjectURL(file) : undefined, clientId: crypto.randomUUID() })
        }} />
      {selected && <div className="mb-2 flex items-center gap-3 rounded-lg border p-2 text-sm">
        {selected.preview && <img src={selected.preview} alt={selected.file.name} className="h-16 w-16 rounded object-contain" />}
        <div className="min-w-0 flex-1"><p className="truncate">{selected.file.name}</p>
          <p className="text-xs text-muted-foreground">{(selected.file.size / 1024).toFixed(0)} KB</p></div>
        <Button type="button" size="icon" variant="ghost" disabled={busy}
          aria-label={t("chat.composer.removeFile")} onClick={() => { setSelected(null); setFileError("") }}><X className="h-4 w-4" /></Button>
      </div>}
      {fileError && <p role="alert" className="mb-2 text-sm text-destructive">{fileError}</p>}
      {uploading && <p role="status" className="mb-2 text-sm text-muted-foreground">{t("chat.composer.uploading")}</p>}
      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2 bg-background transition duration-200">
        <div className="flex items-center gap-2">
          <Button 
            type="button" 
            variant="ghost" 
            size="icon"
            className="flex-shrink-0 h-10 w-10 text-muted-foreground hover:bg-muted rounded-full"
            aria-label={t("chat.composer.attachFile")}
            title={t("chat.composer.fileHint")}
            disabled={busy || !sessionId || !onFileSent}
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip className="h-5 w-5" />
          </Button>
          
          <div className="flex min-w-0 flex-1 items-center bg-background border border-input focus-within:border-primary focus-within:ring-1 focus-within:ring-primary rounded-2xl px-4">
            <textarea
              ref={textareaRef}
              className="max-h-[160px] min-h-[24px] w-full resize-none bg-transparent py-2 text-[14px] text-foreground outline-none placeholder:text-muted-foreground"
              placeholder={t("chat.composer.placeholder")}
              value={localDraft}
              onChange={(e) => setLocalDraft(e.target.value)}
              disabled={busy}
              onKeyDown={handleKeyDown}
              rows={1}
            />
          </div>
          
          <Button 
            type="submit" 
            className="h-10 shrink-0 rounded-xl bg-primary-600 px-3 text-white hover:bg-primary-700 sm:px-4"
            disabled={busy || !hasContent}
            aria-label={t("chat.composer.send")}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{t("chat.composer.sendButton")}</span>
          </Button>
        </div>
      </form>
    </div>
  )
})
