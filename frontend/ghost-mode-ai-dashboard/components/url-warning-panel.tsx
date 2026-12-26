"use client"

import { AlertTriangle, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { UrlVerdict } from "@/lib/verdict"

export function UrlWarningPanel({
  verdict,
  onProceed,
  onCancel,
  proceedLabel = "Open anyway",
  cancelLabel = "Go back",
  showUrl = true,
}: {
  verdict: UrlVerdict
  onProceed?: () => void
  onCancel?: () => void
  proceedLabel?: string
  cancelLabel?: string
  showUrl?: boolean
}) {
  const isDanger = verdict.level === "danger"
  const isCaution = verdict.level === "caution"
  const panelClass = isDanger
    ? "border-destructive/50 bg-destructive/10"
    : isCaution
      ? "border-warning/50 bg-warning/10"
      : "border-primary/40 bg-primary/10"

  return (
    <div className={`rounded-xl border p-5 sm:p-6 ${panelClass}`}>
      <div className="flex items-start gap-3">
        {isDanger ? (
          <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-destructive" />
        ) : isCaution ? (
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-warning" />
        ) : (
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
        )}
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-lg font-bold text-foreground">{verdict.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{verdict.headline}</p>
          </div>

          {showUrl && (
            <p className="break-all font-mono text-xs text-muted-foreground">{verdict.url}</p>
          )}

          <p className="text-sm leading-relaxed text-foreground/90">{verdict.explanation}</p>

          <div className="flex flex-wrap gap-1.5">
            {verdict.indicators.slice(0, 6).map((flag) => (
              <Badge
                key={flag}
                variant="outline"
                className={
                  isDanger
                    ? "danger-signal-badge text-xs"
                    : isCaution
                      ? "border-warning/40 text-warning text-xs"
                      : "border-primary/40 text-primary text-xs"
                }
              >
                {flag}
              </Badge>
            ))}
          </div>

          <div
            className={`rounded-lg border px-3 py-2.5 text-sm ${
              isDanger
                ? "border-destructive/30 bg-destructive/5"
                : isCaution
                  ? "border-warning/30 bg-warning/5"
                  : "border-primary/30 bg-primary/5"
            }`}
          >
            <p className="font-medium text-foreground">What to do</p>
            <p className="mt-1 text-muted-foreground">{verdict.recommendedAction}</p>
          </div>

          {(onProceed || onCancel) && (
            <div className="flex flex-wrap gap-2 pt-1">
              {onCancel && (
                <Button type="button" variant="outline" onClick={onCancel}>
                  {cancelLabel}
                </Button>
              )}
              {onProceed && (
                <Button
                  type="button"
                  variant={verdict.shouldBlock ? "destructive" : isCaution ? "secondary" : "default"}
                  className="gap-2"
                  onClick={onProceed}
                >
                  <ExternalLink className="h-4 w-4" />
                  {verdict.shouldBlock ? "I understand the risk — open" : proceedLabel}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
