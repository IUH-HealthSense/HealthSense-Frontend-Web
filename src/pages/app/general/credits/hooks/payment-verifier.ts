export type PaymentVerification<T> = {
  phase: "checking" | "verified" | "unverified"
  data: T | null
  checkedAt: number | null
  failures: number
}

/** Read failures never manufacture a payment status or discard a known order. */
export function createPaymentVerifier<T>(options: {
  load: (signal: AbortSignal) => Promise<T>
  changed: (snapshot: PaymentVerification<T>) => void
  verified: (value: T) => void
}) {
  let state: PaymentVerification<T> = { phase: "checking", data: null, checkedAt: null, failures: 0 }
  let alive = true
  let revision = 0
  let abort: AbortController | null = null
  let pending: Promise<void> | null = null
  const publish = () => { if (alive) options.changed(state) }
  const accept = (value: T) => {
    if (!alive) return
    state = { phase: "verified", data: value, checkedAt: Date.now(), failures: 0 }
    publish()
    // Rendering/toast/storage failures must not turn a confirmed PAID into a
    // network error. These callbacks are separate from the GET error boundary.
    try { options.verified(value) }
    catch { console.warn("Payment verified; refreshing related UI failed") }
  }
  const check = (): Promise<void> => {
    if (!alive) return Promise.resolve()
    if (pending) return pending
    const version = revision
    const request = new AbortController()
    abort = request
    state = { ...state, phase: "checking" }
    publish()
    const task = async () => {
      let value: T
      try { value = await options.load(request.signal) }
      catch {
        if (alive && revision === version) {
          state = { ...state, phase: "unverified", failures: state.failures + 1 }
          publish()
        }
        return
      }
      if (alive && revision === version) accept(value)
    }
    pending = task().finally(() => {
      if (revision === version) { pending = null; abort = null }
    })
    return pending
  }
  const invalidateRequest = () => { revision++; abort?.abort(); abort = null; pending = null }
  publish()
  return {
    check,
    accept: (value: T) => { invalidateRequest(); accept(value) },
    uncertain: () => {
      if (!alive) return
      invalidateRequest()
      state = { ...state, phase: "unverified", failures: state.failures + 1 }
      publish()
    },
    dispose: () => { alive = false; invalidateRequest() },
  }
}
