import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react"
import { consultationApi } from "@/services/consultation.service"
import { useAuthStore } from "@/stores/auth-store"
import type { ConsultationMessageItem, SendConsultationMessagePayload } from "@/types/consultation"
import { mergeMessages, recoverMessages } from "./message-recovery"
import { createMessageOutbox } from "./message-outbox"
import { useConsultationSocket } from "./use-consultation-socket"

type Message = ConsultationMessageItem
type Snapshot = {
  scope: string
  messages: Message[]
  outgoing: Message[]
  hasMore: boolean
  loadingMore: boolean
}
type Actions = {
  scope: string
  send: (payload: SendConsultationMessagePayload, file?: File) => boolean
  retry: (clientMessageId: string) => void
  refresh: () => void
  receive: (message: Message) => void
  loadOlder: () => Promise<void>
}
const EMPTY_MESSAGES: Message[] = []

function canRetry(error: unknown) {
  const status = (error as { response?: { status?: number } })?.response?.status
  return !status || status === 408 || status === 429 || status >= 500
}

/** Session/account-scoped history, shared by member and doctor workspaces. */
export function useConsultationMessages(
  sessionId: string | number | null | undefined,
  pageSize: number,
  onError: (error: unknown, older: boolean) => void,
  canSend = false,
) {
  const userId = useAuthStore((state) => state.userSession?.userId)
  const role = useAuthStore((state) => state.userSession?.role)
  const senderRole = role === "DOCTOR" ? "DOCTOR" : "MEMBER"
  const id = sessionId == null ? null : String(sessionId)
  const scope = userId != null && id ? `${userId}:${id}` : ""
  const [snapshot, setSnapshot] = useState<Snapshot>({
    scope: "", messages: [], outgoing: [], hasMore: false, loadingMore: false,
  })
  const [retryPlan, setRetryPlan] = useState<{ scope: string; delay: number } | null>(null)
  const actions = useRef<Actions | null>(null)
  const reportError = useEffectEvent(onError)

  useEffect(() => {
    if (!scope || !id) return
    const controller = new AbortController()
    let alive = true
    let messages: Message[] = []
    let outgoing: Message[] = []
    let anchor: Message | null = null
    let initialized = false
    let hasMore = false
    let loadingMore = false
    let syncing = false
    let refreshAgain = false
    let failures = 0

    const publish = () => {
      if (alive) setSnapshot({ scope, messages, outgoing, hasMore, loadingMore })
    }
    const outbox = createMessageOutbox({
      sessionId: id, senderId: String(userId), senderRole,
      publish: (items) => { outgoing = items; publish() },
      receive: (message) => receive(message),
      transport: async (payload, file, signal) => {
        const response = file
          ? await consultationApi.sendAttachment(id, file, payload.content || "", payload.clientMessageId!, signal)
          : await consultationApi.sendMessage(id, payload, signal)
        return response.data
      },
    })
    const refresh = async () => {
      refreshAgain = true
      if (syncing || !alive) return
      syncing = true
      try {
        while (refreshAgain && alive) {
          refreshAgain = false
          setRetryPlan(null)
          try {
            const recovered = await recoverMessages({
              anchor, pageSize, signal: controller.signal,
              fetchPage: async (page, signal) => {
                const response = await consultationApi.listMessages(id, { page, size: pageSize }, signal)
                return response.data.content
              },
            })
            if (!alive) return
            messages = mergeMessages(messages, recovered.messages)
            outbox.acknowledge(recovered.messages)
            if (!initialized) hasMore = recovered.firstPageFull
            initialized = true
            // Move the watermark only after the ENTIRE gap was downloaded.
            anchor = recovered.latest
            failures = 0
            publish()
          } catch (error) {
            if (!alive) return
            refreshAgain = false
            if (failures === 0) reportError(error, false)
            failures++
            if (canRetry(error)) {
              setRetryPlan({ scope, delay: Math.min(4000 * 2 ** Math.min(failures - 1, 3), 30000) })
            }
          }
        }
      } finally {
        syncing = false
      }
    }
    const receive = (message: Message) => {
      if (!alive || String(message.sessionId) !== id) return
      messages = mergeMessages(messages, [message])
      outbox.acknowledge([message])
      publish()
    }
    const loadOlder = async () => {
      const oldest = messages[0]
      if (!alive || loadingMore || !hasMore || !oldest) return
      loadingMore = true
      publish()
      try {
        const response = await consultationApi.listMessagesBefore(id, oldest.id, { page: 1, size: pageSize }, controller.signal)
        if (!alive) return
        messages = mergeMessages(messages, response.data.content)
        outbox.acknowledge(response.data.content)
        hasMore = response.data.content.length === pageSize
      } catch (error) {
        if (alive) reportError(error, true)
      } finally {
        if (alive) { loadingMore = false; publish() }
      }
    }
    const current = { scope, send: outbox.enqueue, retry: outbox.retry, refresh: () => void refresh(), receive, loadOlder }
    actions.current = current
    publish()
    void refresh()

    // SimpleBroker has no subscription receipts. Reconcile periodically as well
    // as on CONNECT to cover the subscribe/HTTP race and a silently stale socket.
    const reconcile = () => {
      if (document.visibilityState !== "hidden" && navigator.onLine !== false) void refresh()
    }
    const timer = setInterval(reconcile, 30000)
    window.addEventListener("online", reconcile)
    document.addEventListener("visibilitychange", reconcile)
    return () => {
      alive = false
      outbox.dispose()
      controller.abort()
      clearInterval(timer)
      window.removeEventListener("online", reconcile)
      document.removeEventListener("visibilitychange", reconcile)
      if (actions.current === current) actions.current = null
    }
  }, [scope, id, pageSize, userId, senderRole])

  const sendOutgoingMessage = useCallback((payload: SendConsultationMessagePayload, file?: File) => {
    if (!canSend || actions.current?.scope !== scope) return false
    return actions.current.send(payload, file)
  }, [scope, canSend])
  const retryMessage = useCallback((clientMessageId: string) => {
    if (canSend && actions.current?.scope === scope) actions.current.retry(clientMessageId)
  }, [scope, canSend])
  const sendOutgoingAttachment = useCallback((file: File, content: string) =>
    sendOutgoingMessage({ type: "TEXT", content }, file), [sendOutgoingMessage])

  const handleIncomingMessage = useCallback((message: Message) => actions.current?.receive(message), [])
  const synchronize = useCallback(() => actions.current?.refresh(), [])
  const handleLoadMoreMessages = useCallback(() => actions.current?.loadOlder(), [])
  useEffect(() => {
    if (!retryPlan || retryPlan.scope !== scope) return
    const timer = setTimeout(synchronize, retryPlan.delay)
    return () => clearTimeout(timer)
  }, [retryPlan, scope, synchronize])
  const { status: socketStatus } = useConsultationSocket(scope ? id : null, handleIncomingMessage, synchronize)
  const current = snapshot.scope === scope
  const displayMessages = useMemo(() => current ? mergeMessages(snapshot.messages, snapshot.outgoing) : EMPTY_MESSAGES,
    [current, snapshot.messages, snapshot.outgoing])
  return {
    sortedMessages: current ? snapshot.messages : EMPTY_MESSAGES,
    displayMessages,
    sendOutgoingMessage,
    sendOutgoingAttachment,
    retryMessage,
    hasMoreMessages: current && snapshot.hasMore,
    loadingMoreMessages: current && snapshot.loadingMore,
    handleIncomingMessage,
    handleLoadMoreMessages,
    socketStatus,
  }
}
