import { useEffect, useState } from "react"

export type RechartsModule = typeof import("recharts")

let cachedRecharts: RechartsModule | null = null
let pendingPromise: Promise<RechartsModule> | null = null

function loadRecharts(): Promise<RechartsModule> {
  if (cachedRecharts) {
    return Promise.resolve(cachedRecharts)
  }
  if (!pendingPromise) {
    pendingPromise = import("recharts").then((mod) => {
      cachedRecharts = mod
      return mod
    })
  }
  return pendingPromise
}

export function useRecharts(): RechartsModule | null {
  const [mod, setMod] = useState<RechartsModule | null>(() => cachedRecharts)

  useEffect(() => {
    if (mod) return
    let cancelled = false
    loadRecharts().then((loaded) => {
      if (!cancelled) {
        setMod(loaded)
      }
    })
    return () => {
      cancelled = true
    }
  }, [mod])

  return mod
}
