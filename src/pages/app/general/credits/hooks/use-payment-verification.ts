import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react"
import { useAuthStore } from "@/stores/auth-store"
import { createPaymentVerifier, type PaymentVerification } from "./payment-verifier"

const EMPTY = { phase: "checking", data: null, checkedAt: null, failures: 0 } as const

export function usePaymentVerification<T>({ identity, load, isPending, onVerified }: {
  identity: string | null
  load: (signal: AbortSignal) => Promise<T>
  isPending: (data: T) => boolean
  onVerified?: (data: T) => void
}) {
  const userId = useAuthStore(state => state.userSession?.userId)
  const scope = identity && userId != null ? `${userId}:${identity}` : null
  const [state, setState] = useState<{ scope: string; snapshot: PaymentVerification<T> } | null>(null)
  const binding = useRef<{ scope: string; verifier: ReturnType<typeof createPaymentVerifier<T>> } | null>(null)
  const fetch = useEffectEvent(load)
  const verified = useEffectEvent((value: T) => onVerified?.(value))
  const pending = useEffectEvent(isPending)

  useEffect(() => {
    if (!scope) return
    const verifier = createPaymentVerifier<T>({ load: fetch, verified,
      changed: snapshot => setState({ scope, snapshot }),
    })
    const current = { scope, verifier }
    binding.current = current
    void verifier.check()
    return () => {
      verifier.dispose()
      if (binding.current === current) binding.current = null
    }
  }, [scope])

  const check = useCallback(() => {
    if (binding.current?.scope === scope) return binding.current.verifier.check()
  }, [scope])
  const snapshot: PaymentVerification<T> = state?.scope === scope ? state.snapshot : EMPTY
  const shouldCheck = useEffectEvent(() => snapshot.phase === "unverified" || snapshot.data == null || pending(snapshot.data))
  useEffect(() => {
    if (!scope || snapshot.phase === "checking" || !shouldCheck()) return
    const delay = snapshot.phase === "unverified" ? Math.min(5000 * 2 ** Math.min(snapshot.failures - 1, 3), 30000) : 3500
    const timer = setTimeout(() => {
      if (navigator.onLine !== false && document.visibilityState !== "hidden") void check()
    }, delay)
    return () => clearTimeout(timer)
  }, [scope, snapshot, check])

  const resume = useEffectEvent(() => {
    if (navigator.onLine !== false && document.visibilityState !== "hidden" && shouldCheck()) void check()
  })
  useEffect(() => {
    if (!scope) return
    const listener = () => resume()
    window.addEventListener("online", listener)
    document.addEventListener("visibilitychange", listener)
    return () => {
      window.removeEventListener("online", listener)
      document.removeEventListener("visibilitychange", listener)
    }
  }, [scope])

  return {
    ...snapshot,
    check,
    accept: useCallback((data: T) => {
      if (binding.current?.scope !== scope) return false
      binding.current.verifier.accept(data)
      return true
    }, [scope]),
    uncertain: useCallback(() => {
      if (binding.current?.scope !== scope) return false
      binding.current.verifier.uncertain()
      void binding.current.verifier.check()
      return true
    }, [scope]),
  }
}
