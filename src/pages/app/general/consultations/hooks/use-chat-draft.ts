import { useState, useSyncExternalStore } from "react"
import { createChatDraft } from "./chat-draft"

/** The composer is keyed by account/session, so the controller never changes ownership. */
export function useChatDraft(accountId: string | number | undefined, sessionId: string | number | undefined) {
  const [controller] = useState(() => {
    let storage: Storage | null = null
    try { storage = window.localStorage } catch { /* Private mode or storage policy. */ }
    return createChatDraft(storage, accountId == null ? "" : String(accountId), sessionId == null ? "" : String(sessionId))
  })
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  return { ...snapshot, ...controller }
}
