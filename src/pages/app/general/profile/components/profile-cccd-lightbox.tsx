import { createPortal } from "react-dom"
import { CreditCard, RotateCcw, RotateCw, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { PreviewImageState } from "./profile-card-helpers"

interface ProfileCccdLightboxProps {
  previewImage: PreviewImageState | null
  onClose: () => void
  onRotateLeft: () => void
  onRotateRight: () => void
}

export function ProfileCccdLightbox({
  previewImage,
  onClose,
  onRotateLeft,
  onRotateRight,
}: ProfileCccdLightboxProps) {
  const { t } = useTranslation("profile")
  if (!previewImage) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b162c]/70 backdrop-blur-xs p-4 animate-in fade-in duration-200 cursor-pointer"
      onClick={onClose}
    >
      <div
        className="relative max-w-3xl w-full bg-slate-900 rounded-2xl p-6 flex flex-col items-center gap-4 text-white shadow-2xl cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between border-b border-slate-800 pb-3">
          <h4 className="text-sm font-extrabold flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary-400" />
            <span>{previewImage.title}</span>
          </h4>
          <button
            type="button"
            aria-label="Close preview"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-800 text-muted-foreground/70 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full h-[60vh] flex items-center justify-center overflow-hidden p-4 bg-slate-950/60 rounded-2xl">
          <img
            src={previewImage.url}
            alt={previewImage.title}
            className="max-h-full max-w-full object-contain rounded-lg"
            style={{
              transform: `rotate(${previewImage.rotate * 90}deg)`,
              transition: "transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          />
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRotateLeft}
            className="rounded-xl border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            <span>{t("cccd.rotateLeft")}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRotateRight}
            className="rounded-xl border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
          >
            <RotateCw className="w-3.5 h-3.5 mr-1.5" />
            <span>{t("cccd.rotateRight")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            className="rounded-xl bg-primary-600 hover:bg-primary-500 font-extrabold text-xs px-5 text-white"
          >
            {t("cccd.close")}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  )
}
