import type { ConsultationMessageItem, SendConsultationMessagePayload } from "@/types/consultation"

type Message = ConsultationMessageItem
type Outgoing = { payload: SendConsultationMessagePayload; file?: File; message: Message; uncertain?: boolean }
type Options = {
  sessionId: string
  senderId: string
  senderRole: Message["senderRole"]
  publish: (messages: Message[]) => void
  receive: (message: Message) => void
  transport: (payload: SendConsultationMessagePayload, file: File | undefined, signal: AbortSignal) => Promise<Message>
}

function failure(error: unknown): Pick<Message, "deliveryState" | "deliveryError"> {
  const response = (error as { response?: { status?: number; data?: { message?: string } } })?.response
  const status = response?.status
  // A missing response, timeout or server error cannot prove that Mongo rejected the write.
  return {
    deliveryState: !status || status === 408 || status >= 500 ? "unverified" : "failed",
    deliveryError: typeof response?.data?.message === "string" ? response.data.message : undefined,
  }
}

/** In-memory, account/session-scoped outbox. Retries reuse immutable content and identity. */
export function createMessageOutbox(options: Options) {
  const entries = new Map<string, Outgoing>()
  const inFlight = new Set<string>()
  const controllers = new Set<AbortController>()
  let alive = true
  const publish = () => options.publish(Array.from(entries.values(), (entry) => entry.message))

  const acknowledge = (messages: Message[]) => {
    for (const message of messages) {
      if (String(message.sessionId) === options.sessionId
        && String(message.senderId) === options.senderId && message.clientMessageId) {
        entries.delete(message.clientMessageId)
      }
    }
    if (alive) publish()
  }

  const attempt = async (id: string) => {
    const entry = entries.get(id)
    if (!alive || !entry || inFlight.has(id)) return
    inFlight.add(id)
    const controller = new AbortController()
    controllers.add(controller)
    entry.message = { ...entry.message, deliveryState: "sending", deliveryError: undefined }
    publish()
    try {
      const message = await options.transport({ ...entry.payload }, entry.file, controller.signal)
      if (!alive) return
      if (String(message.sessionId) !== options.sessionId || String(message.senderId) !== options.senderId
        || (message.clientMessageId != null && message.clientMessageId !== id)) {
        throw new Error("Unexpected message scope")
      }
      // The response to this specific POST also acknowledges older servers without the field.
      entries.delete(id)
      options.receive(message)
      publish()
    } catch (error) {
      // A socket/history acknowledgment may have arrived before a late HTTP failure.
      if (alive && entries.get(id) === entry) {
        const result = failure(error)
        entry.uncertain ||= result.deliveryState === "unverified"
        entry.message = { ...entry.message, ...result, deliveryState: entry.uncertain ? "unverified" : result.deliveryState }
        publish()
      }
    } finally {
      inFlight.delete(id)
      controllers.delete(controller)
    }
  }

  return {
    acknowledge,
    enqueue(payload: SendConsultationMessagePayload, file?: File) {
      if (!alive) return false
      const id = typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `client-${Date.now()}-${Math.random().toString(16).slice(2)}`
      const frozenPayload = { ...payload, clientMessageId: id }
      entries.set(id, {
        payload: frozenPayload, file,
        message: {
          id: `local-${id}`, clientMessageId: id,
          sessionId: options.sessionId, senderId: options.senderId, senderRole: options.senderRole,
          type: file ? (file.type.startsWith("image/") ? "IMAGE" : "FILE") : payload.type,
          content: payload.content, attachmentName: file?.name,
          createdAt: new Date().toISOString(), deliveryState: "sending",
        },
      })
      void attempt(id)
      return true
    },
    retry: (id: string) => { void attempt(id) },
    dispose() {
      alive = false
      controllers.forEach((controller) => controller.abort())
      controllers.clear()
      entries.clear()
    },
  }
}
