import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react"
import { useTranslation } from "react-i18next"

export interface ChatComposerProps {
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

export function useChatComposer({ messageDraft, attachmentUrl, canSend, loading, onMessageChange, onSubmit, sessionId, onSendAttachment }: ChatComposerProps) {
  const { t } = useTranslation("consultation")
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadLock = useRef(false)
  const mounted = useRef(true)
  const [localDraft, setLocalDraft] = useState(messageDraft)
  const [prevMessageDraft, setPrevMessageDraft] = useState(messageDraft)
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
  if (prevMessageDraft !== messageDraft) {
    setPrevMessageDraft(messageDraft)
    setLocalDraft(messageDraft)
  }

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
    try {
      const accepted = onSendAttachment(selected.file, localDraft.trim())
      if (!accepted || !mounted.current) return
      setSelected(null)
      setLocalDraft("")
      onMessageChange("")
    } finally {
      uploadLock.current = false
      if (mounted.current) setUploading(false)
    }
  }

  const submitDraft = async () => {
    if (!canSend || busy || uploadLock.current) return
    if (selected) { await sendFile(); return }
    if (!localDraft.trim() && !attachmentUrl.trim()) return
    uploadLock.current = true
    setSendingText(true)
    try {
      const success = await onSubmit(undefined, localDraft)
      if (success !== false && mounted.current) { setLocalDraft(""); onMessageChange("") }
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
    setSelected({ file, preview: isImage ? URL.createObjectURL(file) : undefined })
  }
  return { textareaRef, fileInputRef, localDraft, setLocalDraft, selected, busy, fileError, uploading,
    hasContent: Boolean(localDraft.trim() || attachmentUrl.trim() || selected), handleKeyDown, handleSubmit, handleFileChange,
    removeFile: () => { setSelected(null); setFileError("") } }
}
