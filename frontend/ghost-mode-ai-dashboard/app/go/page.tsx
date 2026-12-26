"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Shield, Zap } from "lucide-react"
import { analyzeUrlVerdict, ApiError } from "@/lib/api"
import type { UrlVerdict } from "@/lib/verdict"
import { UrlWarningPanel } from "@/components/url-warning-panel"
import { Button } from "@/components/ui/button"
import { looksLikeUrl } from "@/lib/url-utils"

function SafeGatewayContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const rawUrl = searchParams.get("url") ?? ""
  const [verdict, setVerdict] = useState<UrlVerdict | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!rawUrl.trim()) {
      setError("No URL provided. Use ?url=https://example.com")
      setLoading(false)
      return
    }
    if (!looksLikeUrl(rawUrl)) {
      setError("Invalid URL format.")
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)

    analyzeUrlVerdict(rawUrl)
      .then((result) => {
        if (cancelled) return
        setVerdict(result)
        if (result.autoOpenSafe) {
          window.location.replace(result.url)
        }
      })
      .catch((err) => {
        if (cancelled) return
        setError(
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Could not analyze this link."
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [rawUrl])

  const openTarget = () => {
    if (verdict) window.location.href = verdict.url
  }

  return (
    <div className="min-h-screen bg-background grid-pattern flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/40">
            <Shield className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Link Shield</h1>
            <p className="text-sm text-muted-foreground">Analyzing before you open…</p>
          </div>
        </div>

        {loading && (
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card/60 px-5 py-8">
            <Zap className="h-5 w-5 animate-pulse text-primary" />
            <p className="text-sm text-muted-foreground">GhostMode is checking this URL…</p>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-5 py-4 text-sm text-destructive">
            <p className="font-medium">Cannot analyze</p>
            <p className="mt-1">{error}</p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => router.push("/")}>
              Back to dashboard
            </Button>
          </div>
        )}

        {verdict && !loading && !verdict.autoOpenSafe && (
          <UrlWarningPanel
            verdict={verdict}
            onProceed={openTarget}
            onCancel={() => router.push("/")}
            proceedLabel="Continue to site"
            cancelLabel="Cancel"
          />
        )}
      </div>
    </div>
  )
}

export default function SafeGatewayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">
          Loading…
        </div>
      }
    >
      <SafeGatewayContent />
    </Suspense>
  )
}
