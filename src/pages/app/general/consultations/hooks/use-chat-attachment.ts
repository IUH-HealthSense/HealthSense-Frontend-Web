import { useEffect, useRef, useState } from "react"
import { consultationApi } from "@/services/consultation.service"
import type { ConsultationMessageItem } from "@/types/consultation"

export function useAttachmentPreview(message: ConsultationMessageItem) {
  const [attempt, setAttempt] = useState(0)
  const [preview, setPreview] = useState<{ attempt: number; url?: string; blob?: Blob; failed?: boolean }>({ attempt: -1 })
  const isImage = message.type === "IMAGE" && /^(image\/(jpeg|png|gif|webp))$/.test(message.attachmentContentType ?? "")
  const imageUrl = preview.attempt === attempt ? preview.url : undefined
  const failed = preview.attempt === attempt && preview.failed
  useEffect(() => {
    if (!isImage) return
    const request = new AbortController()
    let url: string | undefined
    void consultationApi.downloadAttachment(message.sessionId, message.id, request.signal)
      .then((blob) => {
        if (request.signal.aborted) return
        url = URL.createObjectURL(blob)
        setPreview({ attempt, url, blob })
      })
      .catch(() => {
        if (!request.signal.aborted) setPreview({ attempt, failed: true })
      })
    return () => { request.abort(); if (url) URL.revokeObjectURL(url) }
  }, [isImage, message.sessionId, message.id, attempt])
  return { imageUrl, failed, blob: preview.blob, loading: isImage && !imageUrl && !failed,
    retry: () => setAttempt((previous) => previous + 1) }
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  try {
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = name
    anchor.click()
  } finally {
    // Downloads may finish after the chat unmounts; this timer never updates React state.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

export function useAttachmentDownload(message: ConsultationMessageItem, cachedBlob?: Blob) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const locked = useRef(false)
  useEffect(() => () => controller.current?.abort(), [])
  const download = async () => {
    if (locked.current) return
    locked.current = true
    const request = new AbortController()
    controller.current = request
    setLoading(true)
    setError(false)
    try {
      const blob = cachedBlob ?? await consultationApi.downloadAttachment(message.sessionId, message.id, request.signal)
      if (!request.signal.aborted) saveBlob(blob, message.attachmentName || "attachment")
    } catch {
      if (!request.signal.aborted) setError(true)
    } finally {
      locked.current = false
      setLoading(false)
    }
  }
  return { loading, error, download }
}
