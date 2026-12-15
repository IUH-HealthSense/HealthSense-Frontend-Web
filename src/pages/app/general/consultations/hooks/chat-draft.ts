interface StoredChatDraft {
  schema: 1
  accountId: string
  sessionId: string
  revision: string
  text: string
  fileName?: string
}
export interface ChatDraftSnapshot {
  text: string
  fileName?: string
  restored: boolean
  storageAvailable: boolean
  record: StoredChatDraft | null
}

/** One conversation draft per account. No messages, tokens, file bytes or URLs are stored. */
export function createChatDraft(storage: Storage | null, accountId: string, sessionId: string) {
  const key = `healthsense.chat-draft.v1:${encodeURIComponent(accountId)}:${encodeURIComponent(sessionId)}`
  let record: StoredChatDraft | null = null
  let persistedRaw: string | null = null
  let storageAvailable = Boolean(storage && accountId && sessionId)
  try {
    const raw = storageAvailable ? storage!.getItem(key) : null
    if (raw) {
      const parsed = JSON.parse(raw) as StoredChatDraft
      if (parsed.schema === 1 && parsed.accountId === accountId && parsed.sessionId === sessionId
        && typeof parsed.revision === "string" && typeof parsed.text === "string"
        && (parsed.fileName === undefined || typeof parsed.fileName === "string")) { record = parsed; persistedRaw = raw }
    }
  } catch { storageAvailable = false }
  let snapshot: ChatDraftSnapshot = { text: record?.text || "", fileName: record?.fileName,
    restored: Boolean(record), storageAvailable, record }
  const listeners = new Set<() => void>()
  const publish = (next: ChatDraftSnapshot) => { snapshot = next; listeners.forEach(listener => listener()) }
  const remove = () => {
    if (!storage || !accountId || !sessionId) return false
    try {
      // A late send response must never erase a newer draft written by another tab.
      if (persistedRaw !== null && storage.getItem(key) === persistedRaw) storage.removeItem(key)
      persistedRaw = null
      return true
    } catch { return false }
  }
  const update = (text: string, fileName?: string) => {
    let available = Boolean(storage && accountId && sessionId)
    const next: StoredChatDraft | null = text || fileName ? {
      schema: 1, accountId, sessionId, text, fileName,
      revision: typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    } : null
    if (next && available) {
      try { const raw = JSON.stringify(next); storage!.setItem(key, raw); persistedRaw = raw } catch { available = false }
    } else if (!next) available = remove()
    publish({ text, fileName, record: next, restored: next ? snapshot.restored : false, storageAvailable: available })
  }
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    setText: (text: string) => update(text, snapshot.fileName),
    setFileName: (fileName?: string) => update(snapshot.text, fileName),
    clearIfUnchanged(expected: StoredChatDraft | null) {
      if (snapshot.record !== expected) return false
      const available = remove()
      publish({ text: "", restored: false, record: null, storageAvailable: available })
      return true
    },
  }
}
