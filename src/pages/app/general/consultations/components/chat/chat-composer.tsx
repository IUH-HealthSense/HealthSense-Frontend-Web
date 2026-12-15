import { memo } from "react"
import { Send, Paperclip, X, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"
import { useAuthStore } from "@/stores/auth-store"
import { Button } from "@/components/ui/button"
import { useChatComposer, type ChatComposerProps, type SelectedChatFile } from "../../hooks/use-chat-composer"

function SelectedAttachment({ selected, busy, onRemove }: { selected: SelectedChatFile; busy: boolean; onRemove: () => void }) {
  const { t } = useTranslation("consultation")
  return <div className="mb-2 flex items-center gap-3 rounded-lg border p-2 text-sm">
    {selected.preview && <img src={selected.preview} alt={selected.file.name} className="h-16 w-16 rounded object-contain" />}
    <div className="min-w-0 flex-1"><p className="truncate">{selected.file.name}</p>
      <p className="text-xs text-muted-foreground">{(selected.file.size / 1024).toFixed(0)} KB</p></div>
    <Button type="button" size="icon" variant="ghost" disabled={busy}
      aria-label={t("chat.composer.removeFile")} onClick={onRemove}><X className="h-4 w-4" /></Button>
  </div>
}

export const ChatComposer = memo(function ChatComposer(props: ChatComposerProps) {
  const accountId = useAuthStore(state => state.userSession?.userId)
  return <ChatComposerEditor key={`${accountId}:${props.sessionId}`} {...props} accountId={accountId} />
})

function ChatComposerEditor(props: ChatComposerProps) {
  const { t } = useTranslation("consultation")
  const { draftRestored, draftStorageAvailable, missingFile, textareaRef, fileInputRef, localDraft, setLocalDraft, selected, busy, fileError, uploading,
    hasContent, handleKeyDown, handleSubmit, handleFileChange, removeFile } = useChatComposer(props)
  if (props.readOnlyMode || !props.canSend) {
    const reason = props.readOnlyMode
      ? props.readOnlyReason || t("chat.composer.readOnlyDefault")
      : t("chat.composer.sessionInactive")
    return <div className="flex w-full items-center justify-center border-t border-border bg-muted/30 px-4 py-4">
      <p className="text-center text-sm font-medium text-muted-foreground">{reason}</p>
    </div>
  }
  return <div className="w-full min-w-0 shrink-0 border-t border-border bg-background px-3 py-2.5 sm:px-6">
    <input ref={fileInputRef} type="file" className="hidden"
      accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.doc,.docx,.xlsx,.zip"
      disabled={busy} onChange={handleFileChange} />
    {draftRestored && <p role="status" className="mb-2 text-xs text-muted-foreground">{t("chat.composer.draftRestored")}</p>}
    {!draftStorageAvailable && <p role="alert" className="mb-2 text-xs text-amber-700">{t("chat.composer.draftStorageUnavailable")}</p>}
    {missingFile && <div className="mb-2 flex items-center gap-2 text-xs text-amber-700">
      <p>{t("chat.composer.reselectFile", { name: missingFile })}</p>
      <Button type="button" variant="ghost" size="sm" onClick={removeFile}>{t("chat.composer.removeFile")}</Button>
    </div>}
    {selected && <SelectedAttachment selected={selected} busy={busy} onRemove={removeFile} />}
    {fileError && <p role="alert" className="mb-2 text-sm text-destructive">{fileError}</p>}
    {uploading && <p role="status" className="mb-2 text-sm text-muted-foreground">{t("chat.composer.uploading")}</p>}
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2 bg-background transition duration-200">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon"
          className="h-10 w-10 shrink-0 rounded-full text-muted-foreground hover:bg-muted"
          aria-label={t("chat.composer.attachFile")} title={t("chat.composer.fileHint")}
          disabled={busy || !props.sessionId || !props.onSendAttachment}
          onClick={() => fileInputRef.current?.click()}>
          <Paperclip className="h-5 w-5" />
        </Button>
        <div className="flex min-w-0 flex-1 items-center rounded-2xl border border-input bg-background px-4 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
          <textarea ref={textareaRef}
            className="max-h-[160px] min-h-[24px] w-full resize-none bg-transparent py-2 text-[14px] text-foreground outline-none placeholder:text-muted-foreground"
            placeholder={t("chat.composer.placeholder")} value={localDraft}
            onChange={(event) => setLocalDraft(event.target.value)}
            disabled={busy} onKeyDown={handleKeyDown} rows={1} />
        </div>
        <Button type="submit"
          className="h-10 shrink-0 rounded-xl bg-primary-600 px-3 text-white hover:bg-primary-700 sm:px-4"
          disabled={busy || !hasContent} aria-label={t("chat.composer.send")}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span>{t("chat.composer.sendButton")}</span>
        </Button>
      </div>
    </form>
  </div>
}
