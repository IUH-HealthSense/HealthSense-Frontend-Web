import { Phone } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { isLiveCall } from "@/types/consultation-call"
import { useVoiceCall } from "./voice-call-context"

export function VoiceCallButton({ sessionId, disabled }: { sessionId: string | number; disabled?: boolean }) {
  const voice = useVoiceCall()
  const { t } = useTranslation("voiceCall")
  if (!voice) return null
  return <Button type="button" variant="ghost" size="icon"
    className="h-10 w-10 shrink-0 rounded-full text-primary-700"
    disabled={disabled || voice.busy || Boolean(voice.call && isLiveCall(voice.call))}
    title={t("call")} aria-label={t("call")} onClick={() => void voice.start(sessionId)}>
    <Phone className="h-5 w-5" />
  </Button>
}
