"use client"

import { useMemo } from "react"
import { Download, MousePointerClick, ShieldCheck, Zap } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

const DEFAULT_API =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://127.0.0.1:8000"

export function LinkShieldPanel() {
  const gatewayBase =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"

  const bookmarklet = useMemo(() => {
    const code = `javascript:(function(){var u=encodeURIComponent(location.href);window.open('${gatewayBase}/go?url='+u,'_blank');})();`
    return code
  }, [gatewayBase])

  const steps = [
    {
      icon: MousePointerClick,
      title: "Click any link",
      text: "On email, chat, or social — GhostMode intercepts before the page loads.",
    },
    {
      icon: Zap,
      title: "Instant AI scan",
      text: "Phishing, typosquatting, and scam patterns are checked in under 2 seconds.",
    },
    {
      icon: ShieldCheck,
      title: "Warning or go",
      text: "Dangerous links are blocked with a clear explanation. Safe links open automatically.",
    },
  ]

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <h2 className="text-2xl font-bold">Link Shield</h2>
          <Badge className="bg-primary/20 text-primary border-primary/30">Intercept</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Analyze links before you open them — no copy-paste every time.
        </p>
      </div>

      <Card className="border-primary/30 bg-card/80 shadow-lg shadow-black/20 backdrop-blur-sm">
        <CardContent className="space-y-5 p-5">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Install the browser extension to intercept clicks on any website. GhostMode scans the
            destination URL and shows a warning overlay if something looks wrong.
          </p>

          <div className="grid gap-3">
            {steps.map((step) => (
              <div
                key={step.title}
                className="flex gap-3 rounded-lg border border-border/50 bg-secondary/20 px-4 py-3"
              >
                <step.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold">{step.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{step.text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-border/60 bg-input/40 p-4 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Chrome extension
            </p>
            <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
              <li>Open <code className="text-primary">chrome://extensions</code></li>
              <li>Enable Developer mode</li>
              <li>Load unpacked → select the <code className="text-primary">extension</code> folder in this project</li>
            </ol>
            <p className="text-xs text-muted-foreground">
              API endpoint: <span className="font-mono text-foreground/80">{DEFAULT_API}</span>
            </p>
          </div>

          <div className="rounded-lg border border-border/60 bg-input/40 p-4 space-y-3">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Quick shield (bookmarklet)
            </p>
            <p className="text-sm text-muted-foreground">
              Drag this to your bookmarks bar. Click it on any page to scan the current URL before opening.
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={bookmarklet}
                draggable
                className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                onClick={(e) => e.preventDefault()}
              >
                <ShieldCheck className="h-4 w-4" />
                GhostMode Shield
              </a>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(bookmarklet)
                }}
              >
                Copy bookmarklet
              </Button>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full gap-2"
            onClick={() => {
              const sample = `${gatewayBase}/go?url=${encodeURIComponent("https://chase-secure-verify.com/login")}`
              window.open(sample, "_blank", "noopener,noreferrer")
            }}
          >
            <Download className="h-4 w-4" />
            Try demo (suspicious URL)
          </Button>
        </CardContent>
      </Card>
    </section>
  )
}
