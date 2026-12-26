const URL_IN_TEXT =
  /https?:\/\/[^\s<>"']+|(?:www\.)[a-z0-9][-a-z0-9.]*\.[a-z]{2,}(?:\/[^\s<>"']*)?/gi

export function extractFirstUrl(text: string): string | null {
  const match = text.trim().match(URL_IN_TEXT)
  return match?.[0] ?? null
}

export function looksLikeUrl(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  return /^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed) || /^[a-z0-9][-a-z0-9.]*\.[a-z]{2,}/i.test(trimmed)
}

export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}
