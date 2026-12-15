import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"
import { useChatDraft } from "./use-chat-draft"

export interface ChatComposerProps {
  accountId?: string | number
  messageDraft: string
  attachmentUrl: string
  canSend: boolean
  loading: boolean
  readOnlyMode?: boolean
  readOnlyReason?: string
  onMessageChange: (value: string) => void
  onSubmit: (e?: FormEvent<HTMLFormElement>, contentOverride?: string) => Promise<boolean> | void
  sessionId?: string | number
  onSendAttachment?: (file: File, content: string) => boolean
}
export interface SelectedChatFile { file: File; preview?: string }

export function useChatComposer({ accountId, attachmentUrl, canSend, loading, onMessageChange, onSubmit, sessionId, onSendAttachment }: ChatComposerProps) {
  const { t } = useTranslation("consultation")
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadLock = useRef(false)
  const mounted = useRef(true)
  const draft = useChatDraft(accountId, sessionId)
  const localDraft = draft.text
  const setLocalDraft = draft.setText
  const [selected, setSelected] = useState<SelectedChatFile | null>(null)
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


  const resizeTextarea = useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`
  }, [])
  useEffect(() => { resizeTextarea() }, [localDraft, resizeTextarea])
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

  const sendFile = async () => {
    if (!selected || !sessionId || !onSendAttachment || uploadLock.current || !canSend) return
    uploadLock.current = true
    setUploading(true)
    setFileError("")
    const submitted = draft.getSnapshot().record
    try {
      const accepted = onSendAttachment(selected.file, localDraft.trim())
      if (!accepted || !mounted.current) return
      setSelected(null)
      if (draft.clearIfUnchanged(submitted)) onMessageChange("")
    } catch {
      if (mounted.current) setFileError(t("chat.composer.sendFailed"))
    } finally {
      uploadLock.current = false
      if (mounted.current) setUploading(false)
    }
  }

  const submitDraft = async () => {
    if (!canSend || busy || uploadLock.current) return
    if (selected) { await sendFile(); return }
    if (draft.fileName) { setFileError(t("chat.composer.reselectFile", { name: draft.fileName })); return }
    if (!localDraft.trim() && !attachmentUrl.trim()) return
    uploadLock.current = true
    setSendingText(true)
    setFileError("")
    const submitted = draft.getSnapshot().record
    try {
      const success = await onSubmit(undefined, localDraft)
      if (success !== false && mounted.current && draft.clearIfUnchanged(submitted)) onMessageChange("")
    } catch {
      if (mounted.current) setFileError(t("chat.composer.sendFailed"))
    } finally {
      uploadLock.current = false
      if (mounted.current) setSendingText(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void submitDraft() }
  }
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void submitDraft() }
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!file.size || file.size > 10 * 1024 * 1024 || !/\.(jpe?g|png|webp|pdf|txt|csv|docx?|xlsx|zip)$/i.test(file.name)) {
      setFileError(t("chat.composer.invalidFile")); return
    }
    setFileError("")
    const isImage = /\.(jpe?g|png|webp)$/i.test(file.name)
    draft.setFileName(file.name)
    setSelected({ file, preview: isImage ? URL.createObjectURL(file) : undefined })
  }
  const missingFile = !selected && draft.fileName
  return { draftRestored: draft.restored, draftStorageAvailable: draft.storageAvailable, missingFile,
    textareaRef, fileInputRef, localDraft, setLocalDraft, selected, busy, fileError, uploading,
    hasContent: !missingFile && Boolean(localDraft.trim() || attachmentUrl.trim() || selected), handleKeyDown, handleSubmit, handleFileChange,
    removeFile: () => { setSelected(null); draft.setFileName(undefined); setFileError("") } }
}
