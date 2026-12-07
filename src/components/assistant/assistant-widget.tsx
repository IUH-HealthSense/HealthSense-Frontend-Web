import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react"
import { useTranslation } from "react-i18next"
import {
  AnimatePresence,
  LazyMotion,
  animate,
  domMax,
  m,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  type DragControls,
  type MotionValue,
} from "framer-motion"
import { ChevronLeft, ChevronRight, History, Loader2, Plus, Send, Square, Trash2, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { assistantApi } from "@/services/assistant.service"
import { useAuthStore } from "@/stores/auth-store"
import type { AssistantConversation, AssistantMessage, AssistantStreamEvent } from "@/types/assistant"

import { AssistantMarkdown } from "./assistant-markdown"
import { CaraMascot } from "./cara-mascot"

const STORAGE_KEY = "healthsense.assistant.conversation"
const POSITION_KEY = "healthsense.assistant.position"
const EXPANDED_KEY = "healthsense.assistant.expanded"
const TIP_KEY = "healthsense.assistant.tip-seen"
// Khung chat nằm 12px phía trên nút nổi 56px (56 + 12); nút cố định ở góc phải dưới
const PANEL_GAP = 68
const SUGGESTION_KEYS = ["latest", "workout", "consultation", "navigate"] as const

type Viewport = { w: number; h: number }
type Bounds = { left: number; right: number; top: number; bottom: number }

function storageKey(userId: string | number) {
  return `${STORAGE_KEY}.${userId}`
}

function readViewport(): Viewport {
  return { w: window.innerWidth, h: window.innerHeight }
}

function panelSize(expanded: boolean, vp: Viewport) {
  return {
    w: Math.min(expanded ? 760 : 420, vp.w - 40),
    h: Math.min(640, vp.h - 112),
  }
}

/**
 * Khoảng dịch chuyển cho phép của khung chat (so với vị trí gốc phía trên nút nổi) để khung
 * luôn nằm trọn trong màn hình. Đổi kích thước cửa sổ hay mở rộng khung thì vùng này thu hẹp
 * và khung được kéo ngược vào trong.
 */
function panelBounds(expanded: boolean, vp: Viewport): Bounds {
  const size = panelSize(expanded, vp)
  return {
    left: -(vp.w - 20 - size.w),
    right: 20,
    top: -(vp.h - 20 - PANEL_GAP - size.h),
    bottom: 20,
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.min(Math.max(v, min), max)
}

function readPosition() {
  try {
    const raw = localStorage.getItem(POSITION_KEY)
    if (!raw) return { x: 0, y: 0 }
    const parsed = JSON.parse(raw) as { x?: number; y?: number }
    return { x: Number(parsed.x) || 0, y: Number(parsed.y) || 0 }
  } catch {
    return { x: 0, y: 0 }
  }
}

function readTipVisible() {
  try {
    return localStorage.getItem(TIP_KEY) !== "1"
  } catch {
    return false
  }
}

function persistTipSeen() {
  try {
    localStorage.setItem(TIP_KEY, "1")
  } catch {
    /* bỏ qua */
  }
}

function persistExpanded(expanded: boolean) {
  localStorage.setItem(EXPANDED_KEY, expanded ? "1" : "0")
}

function clampPanelMotion(x: MotionValue<number>, y: MotionValue<number>, bounds: Bounds) {
  const nx = clamp(x.get(), bounds.left, bounds.right)
  const ny = clamp(y.get(), bounds.top, bounds.bottom)
  if (nx !== x.get()) animate(x, nx, { duration: 0.25 })
  if (ny !== y.get()) animate(y, ny, { duration: 0.25 })
  localStorage.setItem(POSITION_KEY, JSON.stringify({ x: nx, y: ny }))
}

// Hiệu ứng "genie" kiểu macOS: khung bị hút vào nút nổi qua một "phễu" ở góc phải dưới.
const CLIP_FULL = "polygon(0% 0%, 100% 0%, 100% 100%, 100% 100%, 0% 100%, 0% 100%)"
const CLIP_MID = "polygon(0% 0%, 100% 0%, 100% 70%, 97% 100%, 90% 100%, 0% 70%)"
const CLIP_TIGHT = "polygon(0% 0%, 100% 0%, 100% 40%, 99% 100%, 96% 100%, 0% 40%)"
const genie = {
  hidden: { opacity: 0, scaleX: 0.2, scaleY: 0.05, y: 60, clipPath: CLIP_TIGHT },
  shown: {
    opacity: [0, 1, 1],
    scaleX: [0.2, 0.92, 1],
    scaleY: [0.05, 0.55, 1],
    y: [60, 20, 0],
    clipPath: [CLIP_TIGHT, CLIP_MID, CLIP_FULL],
    transition: { duration: 0.5, times: [0, 0.55, 1], ease: [0.22, 1, 0.36, 1] as const },
  },
  exit: {
    opacity: [1, 1, 0],
    scaleX: [1, 0.92, 0.2],
    scaleY: [1, 0.55, 0.05],
    y: [0, 20, 60],
    clipPath: [CLIP_FULL, CLIP_MID, CLIP_TIGHT],
    transition: { duration: 0.4, times: [0, 0.45, 1], ease: [0.7, 0, 0.84, 0] as const },
  },
}
const fade = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function patchAssistantMessage(
  prev: AssistantMessage[],
  assistantId: string,
  update: Partial<AssistantMessage>,
  append?: string
) {
  return prev.map((msg) =>
    msg.id === assistantId
      ? { ...msg, ...update, content: append ? msg.content + append : (update.content ?? msg.content) }
      : msg
  )
}

function isUnauthorizedStreamError(err: unknown) {
  return err instanceof Error && err.message === "UNAUTHORIZED"
}

function isSubmitEnterKey(e: KeyboardEvent<HTMLTextAreaElement>) {
  // Đang gõ qua bộ gõ (IME) thì Enter chỉ chốt chữ, không gửi
  return e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing
}

function findInitialConversationId(conversations: AssistantConversation[], userId: string | number) {
  const remembered = localStorage.getItem(storageKey(userId))
  return conversations.find((c) => c.id === remembered)?.id ?? conversations[0]?.id ?? null
}

function handleAssistantStreamEvent(
  event: AssistantStreamEvent,
  handlers: {
    onDelta: (text: string) => void
    onError: (message?: string) => void
    onDone: () => void
  }
) {
  if (event.event === "delta") {
    handlers.onDelta(event.text)
    return
  }
  if (event.event === "error") {
    handlers.onError(event.message)
    return
  }
  if (event.event === "done") {
    handlers.onDone()
  }
}

interface ExecuteStreamSendParams {
  content: string
  conversationId: string | null
  startConversation: () => Promise<string | null>
  setInput: (value: string) => void
  setMessages: React.Dispatch<React.SetStateAction<AssistantMessage[]>>
  setConversations: React.Dispatch<React.SetStateAction<AssistantConversation[]>>
  setStreaming: (streaming: boolean) => void
  setSlow: (slow: boolean) => void
  clearSlow: () => void
  slowTimerRef: RefObject<number | null>
  abortRef: RefObject<AbortController | null>
  streamErrorText: string
  unauthorizedErrorText: string
}

async function executeAssistantSend(params: ExecuteStreamSendParams) {
  const {
    content,
    startConversation,
    setInput,
    setMessages,
    setConversations,
    setStreaming,
    setSlow,
    clearSlow,
    slowTimerRef,
    abortRef,
    streamErrorText,
    unauthorizedErrorText,
  } = params

  let id = params.conversationId
  if (!id) {
    id = await startConversation()
    if (!id) return
  }

  const assistantId = newId()
  setInput("")
  setMessages((prev) => [
    ...prev,
    { id: newId(), role: "user", content },
    { id: assistantId, role: "assistant", content: "", streaming: true },
  ])
  setStreaming(true)
  clearSlow()
  slowTimerRef.current = window.setTimeout(() => setSlow(true), 8000)

  const controller = new AbortController()
  abortRef.current = controller

  const patch = (update: Partial<AssistantMessage>, append?: string) =>
    setMessages((prev) => patchAssistantMessage(prev, assistantId, update, append))

  try {
    await assistantApi.streamChat(
      id,
      content,
      (event) =>
        handleAssistantStreamEvent(event, {
          onDelta: (text) => {
            if (slowTimerRef.current) clearSlow()
            patch({}, text)
          },
          onError: (message) =>
            patch({ error: true, streaming: false, content: message || streamErrorText }),
          onDone: () => patch({ streaming: false }),
        }),
      controller.signal
    )
    patch({ streaming: false })
    // Hội thoại vừa có tiêu đề (câu hỏi đầu tiên): làm mới danh sách
    assistantApi.listConversations().then((res) => setConversations(res.data)).catch(() => undefined)
  } catch (err) {
    if (controller.signal.aborted) return
    patch({
      error: true,
      streaming: false,
      content: isUnauthorizedStreamError(err) ? unauthorizedErrorText : streamErrorText,
    })
  } finally {
    clearSlow()
    if (abortRef.current === controller) abortRef.current = null
    setStreaming(false)
  }
}

async function loadConversationById(
  id: string,
  userId: string | number | undefined,
  callbacks: {
    setLoadError: (err: string | null) => void
    setConversationId: (id: string) => void
    setMessages: (messages: AssistantMessage[]) => void
    errorText: string
  }
) {
  callbacks.setLoadError(null)
  try {
    const res = await assistantApi.getMessages(id)
    callbacks.setConversationId(id)
    callbacks.setMessages(res.data.map((msg) => ({ id: newId(), role: msg.role, content: msg.content })))
    if (userId != null) localStorage.setItem(storageKey(userId), id)
  } catch {
    callbacks.setLoadError(callbacks.errorText)
  }
}

async function createConversationForUser(
  userId: string | number | undefined,
  callbacks: {
    setLoadError: (err: string | null) => void
    setConversations: React.Dispatch<React.SetStateAction<AssistantConversation[]>>
    setConversationId: (id: string) => void
    setMessages: (messages: AssistantMessage[]) => void
    errorText: string
  }
) {
  callbacks.setLoadError(null)
  try {
    const res = await assistantApi.createConversation()
    callbacks.setConversations((prev) => [res.data, ...prev])
    callbacks.setConversationId(res.data.id)
    callbacks.setMessages([])
    if (userId != null) localStorage.setItem(storageKey(userId), res.data.id)
    return res.data.id
  } catch {
    callbacks.setLoadError(callbacks.errorText)
    return null
  }
}

async function deleteConversationById(
  id: string,
  activeConversationId: string | null,
  userId: string | number | undefined,
  callbacks: {
    setConversations: React.Dispatch<React.SetStateAction<AssistantConversation[]>>
    setConversationId: (id: string | null) => void
    setMessages: (messages: AssistantMessage[]) => void
    setLoadError: (err: string | null) => void
    errorText: string
  }
) {
  try {
    await assistantApi.deleteConversation(id)
    callbacks.setConversations((prev) => prev.filter((c) => c.id !== id))
    if (id === activeConversationId) {
      callbacks.setConversationId(null)
      callbacks.setMessages([])
      if (userId != null) localStorage.removeItem(storageKey(userId))
    }
  } catch {
    callbacks.setLoadError(callbacks.errorText)
  }
}

function AssistantTipBubble({ onDismiss }: { onDismiss: () => void }) {
  const { t } = useTranslation("assistant")
  return (
    <div className="absolute bottom-full right-0 mb-3 w-64 motion-safe:animate-fade-up">
      <div className="relative rounded-2xl border border-border/70 bg-card p-3 pr-8 text-xs leading-relaxed text-foreground shadow-card">
        <p className="font-bold text-primary">{t("tip.title")}</p>
        <p className="mt-0.5 text-muted-foreground">{t("tip.body")}</p>
        <button
          type="button"
          aria-label={t("close")}
          onClick={onDismiss}
          className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        <span
          className="absolute -bottom-1.5 right-6 h-3 w-3 rotate-45 border-b border-r border-border/70 bg-card"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}

function AssistantFabButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { t } = useTranslation("assistant")
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={open ? t("close") : t("open")}
      className={cn(
        "flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-lg transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        open && "scale-95"
      )}
    >
      {open ? (
        <X className="h-6 w-6" />
      ) : (
        <span className="cara-wiggle inline-flex">
          <CaraMascot size={46} />
        </span>
      )}
    </button>
  )
}

function AssistantHistoryPanel({
  conversations,
  conversationId,
  onSelect,
  onRemove,
}: {
  conversations: AssistantConversation[]
  conversationId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
}) {
  const { t } = useTranslation("assistant")
  return (
    <div className="max-h-48 overflow-y-auto border-b border-border bg-muted/30 p-2 text-sm">
      {conversations.length === 0 ? (
        <p className="px-2 py-3 text-center text-xs text-muted-foreground">{t("noHistory")}</p>
      ) : (
        conversations.map((c) => (
          <div
            key={c.id}
            className={cn(
              "group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-accent",
              c.id === conversationId && "bg-accent"
            )}
          >
            <button
              type="button"
              className="min-w-0 flex-1 truncate text-left"
              onClick={() => onSelect(c.id)}
            >
              {c.title || t("untitled")}
            </button>
            <button
              type="button"
              aria-label="delete"
              onClick={() => onRemove(c.id)}
              className="shrink-0 rounded p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))
      )}
    </div>
  )
}

function AssistantMessageBubble({ message, slow }: { message: AssistantMessage; slow: boolean }) {
  const { t } = useTranslation("assistant")
  const isUser = message.role === "user"
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2.5",
          isUser ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted",
          message.error && "border border-destructive/40 bg-destructive/10 text-destructive"
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap text-sm">{message.content}</p>
        ) : message.content ? (
          <AssistantMarkdown content={message.content} className={message.error ? "text-destructive" : undefined} />
        ) : (
          <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {slow ? t("thinkingSlow") : t("thinking")}
          </span>
        )}
      </div>
    </div>
  )
}

function AssistantMessageList({
  messages,
  loadError,
  slow,
  bottomRef,
  onSelectSuggestion,
}: {
  messages: AssistantMessage[]
  loadError: string | null
  slow: boolean
  bottomRef: RefObject<HTMLDivElement | null>
  onSelectSuggestion: (text: string) => void
}) {
  const { t } = useTranslation("assistant")
  return (
    <div className="flex-1 overflow-y-auto px-4 py-3">
      {loadError && (
        <p className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">{loadError}</p>
      )}

      {messages.length === 0 && (
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <CaraMascot size={56} />
            <p className="pt-1 text-sm text-muted-foreground">{t("welcome")}</p>
          </div>
          <div className="flex flex-col gap-2">
            {SUGGESTION_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onSelectSuggestion(t(`suggestions.${key}`))}
                className="rounded-xl border border-border bg-background px-3 py-2 text-left text-sm transition-colors hover:border-primary/40 hover:bg-accent"
              >
                {t(`suggestions.${key}`)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {messages.map((msg) => (
          <AssistantMessageBubble key={msg.id} message={msg} slow={slow} />
        ))}
      </div>
      <div ref={bottomRef} />
    </div>
  )
}

function AssistantComposer({
  input,
  streaming,
  inputRef,
  onChange,
  onKeyDown,
  onSend,
  onStop,
}: {
  input: string
  streaming: boolean
  inputRef: RefObject<HTMLTextAreaElement | null>
  onChange: (value: string) => void
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void
  onSend: () => void
  onStop: () => void
}) {
  const { t } = useTranslation("assistant")
  return (
    <div className="border-t border-border p-3">
      <div className="flex items-end gap-2">
        <Textarea
          ref={inputRef}
          value={input}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t("placeholder")}
          rows={1}
          className="max-h-32 min-h-10 flex-1 resize-none text-sm"
          disabled={streaming}
        />
        {streaming ? (
          <Button type="button" variant="outline" size="icon" aria-label={t("stop")} onClick={onStop} className="h-10 w-10 shrink-0">
            <Square className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            aria-label={t("send")}
            onClick={onSend}
            disabled={!input.trim()}
            className="h-10 w-10 shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        )}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{t("disclaimer")}</p>
    </div>
  )
}

interface AssistantChatPanelProps {
  x: MotionValue<number>
  y: MotionValue<number>
  dragControls: DragControls
  bounds: Bounds
  reducedMotion: boolean | null
  expanded: boolean
  streaming: boolean
  showHistory: boolean
  conversations: AssistantConversation[]
  conversationId: string | null
  messages: AssistantMessage[]
  loadError: string | null
  slow: boolean
  input: string
  bottomRef: RefObject<HTMLDivElement | null>
  inputRef: RefObject<HTMLTextAreaElement | null>
  onToggleExpand: () => void
  onStartDrag: (e: PointerEvent) => void
  onToggleHistory: () => void
  onNewConversation: () => void
  onSelectConversation: (id: string) => void
  onRemoveConversation: (id: string) => void
  onInputChange: (value: string) => void
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void
  onSend: (text?: string) => void
  onStop: () => void
}

function AssistantChatPanel(props: AssistantChatPanelProps) {
  const { t } = useTranslation("assistant")
  const {
    x,
    y,
    dragControls,
    bounds,
    reducedMotion,
    expanded,
    streaming,
    showHistory,
    conversations,
    conversationId,
    messages,
    loadError,
    slow,
    input,
    bottomRef,
    inputRef,
    onToggleExpand,
    onStartDrag,
    onToggleHistory,
    onNewConversation,
    onSelectConversation,
    onRemoveConversation,
    onInputChange,
    onKeyDown,
    onSend,
    onStop,
  } = props

  return (
    <m.div
      key="panel"
      className="absolute bottom-[68px] right-0"
      style={{ x, y }}
      drag
      dragListener={false}
      dragControls={dragControls}
      dragMomentum={false}
      dragElastic={0}
      dragConstraints={bounds}
      onDragEnd={() => localStorage.setItem(POSITION_KEY, JSON.stringify({ x: x.get(), y: y.get() }))}
    >
      <m.div
        role="dialog"
        aria-label={t("title")}
        variants={reducedMotion ? fade : genie}
        initial="hidden"
        animate="shown"
        exit="exit"
        style={{ transformOrigin: "100% 100%" }}
        className={cn(
          "relative flex h-[min(640px,calc(100vh-7rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl transition-[width] duration-300",
          expanded ? "w-[min(760px,calc(100vw-2.5rem))]" : "w-[min(420px,calc(100vw-2.5rem))]"
        )}
      >
        <button
          type="button"
          aria-label={expanded ? t("collapse") : t("expand")}
          title={expanded ? t("collapse") : t("expand")}
          onClick={onToggleExpand}
          className="absolute left-0 top-1/2 z-10 flex h-14 w-4 -translate-y-1/2 items-center justify-center rounded-r-lg border border-l-0 border-border bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {expanded ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>

        <div
          onPointerDown={onStartDrag}
          className="flex cursor-grab touch-none select-none items-center gap-3 border-b border-border px-4 py-3 active:cursor-grabbing"
        >
          <CaraMascot size={40} mood={streaming ? "thinking" : "happy"} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{t("title")}</p>
            <p className="truncate text-xs text-muted-foreground">{t("subtitle")}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("history")}
            onClick={onToggleHistory}
            className={cn("h-8 w-8", showHistory && "bg-accent")}
          >
            <History className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("newConversation")}
            onClick={onNewConversation}
            className="h-8 w-8"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {showHistory && (
          <AssistantHistoryPanel
            conversations={conversations}
            conversationId={conversationId}
            onSelect={onSelectConversation}
            onRemove={onRemoveConversation}
          />
        )}

        <AssistantMessageList
          messages={messages}
          loadError={loadError}
          slow={slow}
          bottomRef={bottomRef}
          onSelectSuggestion={(text) => onSend(text)}
        />

        <AssistantComposer
          input={input}
          streaming={streaming}
          inputRef={inputRef}
          onChange={onInputChange}
          onKeyDown={onKeyDown}
          onSend={() => onSend()}
          onStop={onStop}
        />
      </m.div>
    </m.div>
  )
}

/**
 * Trợ lý AI nổi ở góc phải dưới của mọi trang trong app.
 * Câu trả lời nhận theo thời gian thực qua SSE; lịch sử lưu ở máy chủ theo hội thoại.
 */
export function AssistantWidget() {
  const { t } = useTranslation("assistant")
  const userId = useAuthStore((s) => s.userSession?.userId)

  const [open, setOpen] = useState(false)
  const [tipVisible, setTipVisible] = useState(readTipVisible)
  const [showHistory, setShowHistory] = useState(false)
  const [conversations, setConversations] = useState<AssistantConversation[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [input, setInput] = useState("")
  const [streaming, setStreaming] = useState(false)
  const [slow, setSlow] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(() => localStorage.getItem(EXPANDED_KEY) === "1")
  const [viewport, setViewport] = useState<Viewport>(readViewport)

  const slowTimerRef = useRef<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const dragControls = useDragControls()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const reducedMotion = useReducedMotion()
  const bounds = useMemo(() => panelBounds(expanded, viewport), [expanded, viewport])

  useEffect(() => {
    const saved = readPosition()
    x.set(saved.x)
    y.set(saved.y)
    const onResize = () => setViewport(readViewport())
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [x, y])

  useEffect(() => {
    clampPanelMotion(x, y, bounds)
  }, [bounds, x, y])

  useEffect(() => {
    persistExpanded(expanded)
  }, [expanded])

  const loadConversation = useCallback(
    (id: string) =>
      loadConversationById(id, userId, {
        setLoadError,
        setConversationId,
        setMessages,
        errorText: t("errors.load"),
      }),
    [t, userId]
  )

  const startConversation = useCallback(
    () =>
      createConversationForUser(userId, {
        setLoadError,
        setConversations,
        setConversationId,
        setMessages,
        errorText: t("errors.load"),
      }),
    [t, userId]
  )

  useEffect(() => {
    if (!open || userId == null || conversationId) return
    let cancelled = false
    assistantApi
      .listConversations()
      .then((res) => {
        if (cancelled) return
        setConversations(res.data)
        const candidate = findInitialConversationId(res.data, userId)
        if (candidate) return loadConversation(candidate)
      })
      .catch(() => {
        if (!cancelled) setLoadError(t("errors.load"))
      })
    return () => {
      cancelled = true
    }
  }, [open, userId, conversationId, loadConversation, t])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
  }, [messages, open])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open, conversationId])

  const dismissTip = () => {
    setTipVisible(false)
    persistTipSeen()
  }

  const clearSlow = () => {
    if (slowTimerRef.current) window.clearTimeout(slowTimerRef.current)
    slowTimerRef.current = null
    setSlow(false)
  }

  const stop = () => {
    clearSlow()
    abortRef.current?.abort()
    abortRef.current = null
    setStreaming(false)
    setMessages((prev) => prev.map((msg) => (msg.streaming ? { ...msg, streaming: false } : msg)))
  }

  const send = (text?: string) => {
    const content = (text ?? input).trim()
    if (!content || streaming) return
    void executeAssistantSend({
      content,
      conversationId,
      startConversation,
      setInput,
      setMessages,
      setConversations,
      setStreaming,
      setSlow,
      clearSlow,
      slowTimerRef,
      abortRef,
      streamErrorText: t("errors.stream"),
      unauthorizedErrorText: t("errors.unauthorized"),
    })
  }

  const removeConversation = (id: string) => {
    void deleteConversationById(id, conversationId, userId, {
      setConversations,
      setConversationId,
      setMessages,
      setLoadError,
      errorText: t("errors.load"),
    })
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isSubmitEnterKey(e)) return
    e.preventDefault()
    send()
  }

  const startDrag = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return
    dragControls.start(e)
  }

  if (userId == null) return null

  return (
    <LazyMotion features={domMax} strict>
      <div className="fixed bottom-24 right-5 z-40 h-14 w-14">
        {tipVisible && !open && <AssistantTipBubble onDismiss={dismissTip} />}

        <AssistantFabButton
          open={open}
          onToggle={() => {
            if (tipVisible) dismissTip()
            setOpen((v) => !v)
          }}
        />

        <AnimatePresence>
          {open && (
            <AssistantChatPanel
              x={x}
              y={y}
              dragControls={dragControls}
              bounds={bounds}
              reducedMotion={reducedMotion}
              expanded={expanded}
              streaming={streaming}
              showHistory={showHistory}
              conversations={conversations}
              conversationId={conversationId}
              messages={messages}
              loadError={loadError}
              slow={slow}
              input={input}
              bottomRef={bottomRef}
              inputRef={inputRef}
              onToggleExpand={() => setExpanded((v) => !v)}
              onStartDrag={startDrag}
              onToggleHistory={() => setShowHistory((v) => !v)}
              onNewConversation={() => {
                stop()
                setShowHistory(false)
                void startConversation()
              }}
              onSelectConversation={(id) => {
                stop()
                setShowHistory(false)
                void loadConversation(id)
              }}
              onRemoveConversation={removeConversation}
              onInputChange={setInput}
              onKeyDown={onKeyDown}
              onSend={send}
              onStop={stop}
            />
          )}
        </AnimatePresence>
      </div>
    </LazyMotion>
  )
}
