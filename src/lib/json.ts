/** Preserve integer IDs before JSON.parse can round them; never rewrite quoted text. */
export function parseJsonWithExactIntegers<T = unknown>(json: string): T {
  const preserved = json.replace(/"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g, (token) => {
    if (token.startsWith('"') || !/^-?\d+$/.test(token)) return token
    return Number.isSafeInteger(Number(token)) ? token : `"${token}"`
  })
  return JSON.parse(preserved) as T
}

/** Axios also passes blobs, empty bodies and non-JSON error responses here. */
export function parseJsonPreservingUnsafeIntegers(data: unknown): unknown {
  if (typeof data !== "string" || !data.trim()) return data
  try {
    return parseJsonWithExactIntegers(data)
  } catch {
    return data
  }
}
