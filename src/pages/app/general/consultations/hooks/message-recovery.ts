import type { ConsultationMessageItem } from "@/types/consultation"

type Message = ConsultationMessageItem

/** Share one identity across HTTP responses, socket echoes and history pages. */
export function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map(current.map((message) => [String(message.id), message]))
  for (const message of incoming) byId.set(String(message.id), message)
  return [...byId.values()].sort((a, b) => {
    const time = Date.parse(a.createdAt ?? "") - Date.parse(b.createdAt ?? "")
    return (Number.isFinite(time) && time !== 0) ? time : String(a.id).localeCompare(String(b.id))
  })
}

/**
 * The API has no "after" cursor. Walk newest-first pages back to the last
 * HTTP-confirmed message, NOT the newest socket echo (which may follow a gap).
 * Offset pages can overlap while messages arrive; merge by ID, and keep reading
 * through the anchor's timestamp so equal-time messages aren't cut off early.
 */
export async function recoverMessages({
  anchor,
  pageSize,
  fetchPage,
  signal,
}: {
  anchor: Message | null
  pageSize: number
  fetchPage: (page: number, signal: AbortSignal) => Promise<Message[]>
  signal: AbortSignal
}) {
  let recovered: Message[] = []
  let latest: Message | null = null
  let firstPageFull = false
  let foundAnchor = false
  const anchorTime = Date.parse(anchor?.createdAt ?? "")

  for (let page = 1; ; page++) {
    signal.throwIfAborted()
    const batch = await fetchPage(page, signal)
    signal.throwIfAborted()
    if (page === 1) {
      latest = batch[0] ?? null
      firstPageFull = batch.length === pageSize
    }
    recovered = mergeMessages(recovered, batch)
    foundAnchor ||= batch.some((message) => String(message.id) === anchor?.id)
    const pastAnchor = !Number.isFinite(anchorTime)
      || batch.some((message) => Date.parse(message.createdAt ?? "") < anchorTime)
    if (!anchor || batch.length < pageSize || (foundAnchor && pastAnchor)) break
  }

  return { messages: recovered, latest, firstPageFull }
}
