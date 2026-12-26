"use client"

import { useCallback, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Zap } from "lucide-react"
import { analyzeUrlVerdict } from "@/lib/api"
import type { UrlVerdict } from "@/lib/verdict"
import { UrlWarningPanel } from "@/components/url-warning-panel"
import { normalizeUrlInput } from "@/lib/url-utils"

function isExternalHttpLink(href: string, base: string): string | null {
  if (!href || /^(mailto:|tel:|javascript:|#)/i.test(href)) return null
  try {
    const resolved = new URL(href, base).href
    const parsed = new URL(resolved)
    if (!/^https?:$/i.test(parsed.protocol)) return null
    if (parsed.origin === window.location.origin) return null
    return resolved
  } catch {
    return null
  }
}

export function LinkInterceptGuard({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)
  const [shieldActive, setShieldActive] = useState(true)
  const [loading, setLoading] = useState(false)
  const [verdict, setVerdict] = useState<UrlVerdict | null>(null)
  const [pendingUrl, setPendingUrl] = useState<string | null>(null)
  const [openInNewTab, setOpenInNewTab] = useState(false)

  useEffect(() => {
    setMounted(true)
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/go")) {
      setShieldActive(false)
    }
  }, [])

  const closeModal = useCallback(() => {
    setVerdict(null)
    setPendingUrl(null)
    setLoading(false)
  }, [])

  const proceed = useCallback(() => {
    if (!pendingUrl) return
    if (openInNewTab) {
      window.open(pendingUrl, "_blank", "noopener,noreferrer")
    } else {
      window.location.assign(pendingUrl)
    }
    closeModal()
  }, [pendingUrl, openInNewTab, closeModal])

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!shieldActive || loading || verdict) return

      const target = event.target as HTMLElement | null
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!anchor) return

      const href = anchor.getAttribute("href")
      if (!href) return

      const resolved = isExternalHttpLink(href, document.baseURI)
      if (!resolved) return

      event.preventDefault()
      event.stopPropagation()

      setLoading(true)
      setPendingUrl(resolved)
      setOpenInNewTab(anchor.target === "_blank")

      analyzeUrlVerdict(resolved)
        .then((result) => {
          setVerdict(result)
          if (result.autoOpenSafe) {
            if (anchor.target === "_blank") {
              window.open(result.url, "_blank", "noopener,noreferrer")
            } else {
              window.location.assign(result.url)
            }
            closeModal()
          }
        })
        .catch(() => {
          setVerdict({
            url: normalizeUrlInput(resolved),
            level: "caution",
            status: "suspicious",
            riskScore: 50,
            title: "Could not verify link",
            headline: "Analysis unavailable",
            indicators: ["API unreachable"],
            explanation: "GhostMode could not reach the analysis service. Proceed only if you trust this link.",
            recommendedAction: "Try again later or check the URL on the Links tab.",
            confidence: 50,
            spoofDetection: "Unknown",
            shouldBlock: false,
            autoOpenSafe: false,
          })
        })
        .finally(() => setLoading(false))
    }

    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [shieldActive, loading, verdict, closeModal])

  const modal =
    mounted &&
  (loading || verdict) &&
  createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg">
        {loading && !verdict && (
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card px-5 py-8">
            <Zap className="h-5 w-5 animate-pulse text-primary" />
            <p className="text-sm text-muted-foreground">GhostMode is checking this link…</p>
          </div>
        )}
        {verdict && !verdict.autoOpenSafe && (
          <UrlWarningPanel
            verdict={verdict}
            onProceed={proceed}
            onCancel={closeModal}
            proceedLabel="Continue to site"
            cancelLabel="Cancel"
          />
        )}
      </div>
    </div>,
    document.body
  )

  return (
    <>
      {children}
      {modal}
    </>
  )
}
