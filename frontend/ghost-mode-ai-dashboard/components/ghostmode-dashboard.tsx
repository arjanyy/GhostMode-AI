"use client"

import { useState, useRef, useEffect, useCallback, type CSSProperties } from "react"
import {
  Shield,
  Search,
  Link2,
  MessageSquare,
  Eye,
  LayoutDashboard,
  Zap,
  CircleCheck,
  Activity,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Timer,
  Check,
  AlertTriangle,
  ShieldAlert,
  MousePointerClick,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { analyzeMessage as analyzeMessageApi, analyzeUrlVerdict, ApiError } from "@/lib/api"
import { looksLikeUrl, normalizeUrlInput } from "@/lib/url-utils"
import { LinkShieldPanel } from "@/components/link-shield-panel"
import { UrlWarningPanel } from "@/components/url-warning-panel"
import type { AnalysisResult, LinkCheckResult } from "@/lib/types"
import type { UrlVerdict } from "@/lib/verdict"

type RiskLevel = "low" | "medium" | "high"

function getRiskLevel(score: number): RiskLevel {
  if (score >= 70) return "high"
  if (score >= 40) return "medium"
  return "low"
}

function AiPoweredBadge() {
  return (
    <span className="ai-powered-badge">
      <Sparkles className="ai-powered-badge__icon" strokeWidth={2} aria-hidden />
      AI-POWERED
    </span>
  )
}

function ScoreMetric({
  label,
  value,
  tone,
  riskLevel = "low",
}: {
  label: string
  value: number
  tone: "risk" | "confidence"
  riskLevel?: RiskLevel
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)))
  const isFull = clamped >= 100
  const fillTone =
    tone === "risk"
      ? riskLevel === "high"
        ? "score-metric-fill--danger"
        : riskLevel === "medium"
          ? "score-metric-fill--warning"
          : riskLevel === "low"
            ? "score-metric-fill--safe"
            : ""
      : ""
  const valueTone =
    tone === "risk"
      ? riskLevel === "high"
        ? "score-metric-value--danger"
        : riskLevel === "medium"
          ? "score-metric-value--warning"
          : riskLevel === "low"
            ? "score-metric-value--safe"
            : "score-metric-value--risk"
      : "score-metric-value--confidence"
  const trackTone =
    tone === "risk" && riskLevel === "high"
      ? "score-metric-track--danger"
      : tone === "risk" && riskLevel === "medium"
        ? "score-metric-track--warning"
        : tone === "risk" && riskLevel === "low"
          ? "score-metric-track--safe"
          : ""

  return (
    <div className="score-metric">
      <p className="score-metric-label">{label}</p>
      <div className="score-metric-row">
        <div className={`score-metric-track ${trackTone}`}>
          <span
            className={`score-metric-fill ${isFull ? "score-metric-fill--full" : ""} ${fillTone}`}
            style={{ width: `${clamped}%` }}
          />
        </div>
        <span className={`score-metric-value ${valueTone}`}>{clamped}%</span>
      </div>
    </div>
  )
}

function getStatusPillLabel(riskLevel: RiskLevel) {
  if (riskLevel === "high") return "HIGH RISK"
  if (riskLevel === "medium") return "MEDIUM RISK"
  return "LOW RISK"
}

function VerdictResultBody({
  riskLevel,
  indicators,
  explanation,
  recommendedAction,
  linkDetails,
  children,
}: {
  riskLevel: "low" | "medium"
  indicators: string[]
  explanation: string
  recommendedAction: string
  linkDetails?: { url: string; spoofDetection: string }
  children?: React.ReactNode
}) {
  const tone = riskLevel === "low" ? "safe" : "warning"
  const indicatorClass = riskLevel === "low" ? "safe-signal-badge" : "warning-signal-badge"
  const linkUrlClass = riskLevel === "low" ? "safe-link-url" : "warning-link-url"

  return (
    <div className={`${tone}-result-body`}>
      {linkDetails ? (
        <>
          <p className={linkUrlClass}>{linkDetails.url}</p>
          <p className={`${tone}-detail-text text-sm`}>
            Spoof: <span>{linkDetails.spoofDetection}</span>
          </p>
        </>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {indicators.map((item) => (
          <span key={item} className={indicatorClass}>
            {riskLevel === "low" && item.toLowerCase().includes("no") ? (
              <CircleCheck className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} aria-hidden />
            )}
            {item}
          </span>
        ))}
      </div>
      <section>
        <p className={`${tone}-section-label`}>AI explanation</p>
        <p className={`${tone}-explanation`}>{explanation}</p>
      </section>
      <div className={`${tone}-action-card`}>
        <div className={`${tone}-action-header`}>
          {riskLevel === "low" ? (
            <CircleCheck className={`${tone}-action-icon`} strokeWidth={2.25} aria-hidden />
          ) : (
            <AlertTriangle className={`${tone}-action-icon`} strokeWidth={2.25} aria-hidden />
          )}
          <span>Recommended action</span>
        </div>
        <p className={`${tone}-action-text`}>{recommendedAction}</p>
      </div>
      {children}
    </div>
  )
}

function ScanResultPanel({
  title,
  riskScore,
  confidence,
  getRiskColor,
  variant = "scan",
  explanation = "",
  recommendedAction = "",
  indicators = [],
  linkDetails,
  children,
}: {
  title: string
  riskScore: number
  confidence: number
  getRiskColor: (score: number) => string
  variant?: "scan" | "link"
  explanation?: string
  recommendedAction?: string
  indicators?: string[]
  linkDetails?: { url: string; spoofDetection: string }
  children?: React.ReactNode
}) {
  const riskLevel = getRiskLevel(riskScore)
  const statusPill = getStatusPillLabel(riskLevel)

  const dangerEyebrow =
    variant === "link" ? "Malicious link detected" : "Critical threat detected"
  const dangerSub =
    variant === "link"
      ? "Do not open this URL. Do not enter credentials or download anything from this site."
      : "Do not click links, open attachments, or share personal information."

  if (riskLevel === "high") {
    return (
      <div className="scan-result-panel scan-result-panel--danger">
        <div className="danger-hero" role="alert">
          <div className="danger-hero-glow" aria-hidden />
          <div className="danger-hero-icon-wrap">
            <ShieldAlert className="danger-hero-icon" strokeWidth={2} />
          </div>
          <div className="danger-hero-copy">
            <p className="danger-hero-eyebrow">{dangerEyebrow}</p>
            <h3 className="danger-hero-title">{title}</h3>
            <p className="danger-hero-sub">{dangerSub}</p>
          </div>
        </div>
        <div className="danger-metrics-block">
          <ScoreMetric label="Risk Score" value={riskScore} tone="risk" riskLevel="high" />
          <ScoreMetric label="Detection Confidence" value={confidence} tone="confidence" />
        </div>
        {children ? <div className="danger-result-body">{children}</div> : null}
      </div>
    )
  }

  if (riskLevel === "low") {
    return (
      <div className="scan-result-panel scan-result-panel--safe">
        <div className="safe-result-header">
          <div>
            <p className="safe-result-eyebrow">Threat type</p>
            <h3 className="safe-result-title">{title}</h3>
          </div>
          <span className="safe-status-pill">{statusPill}</span>
        </div>
        <div className="safe-metrics-block">
          <ScoreMetric label="Risk Score" value={riskScore} tone="risk" riskLevel="low" />
          <ScoreMetric label="Detection Confidence" value={confidence} tone="confidence" />
        </div>
        <VerdictResultBody
          riskLevel="low"
          indicators={indicators}
          explanation={explanation}
          recommendedAction={recommendedAction}
          linkDetails={linkDetails}
        >
          {children}
        </VerdictResultBody>
      </div>
    )
  }

  return (
    <div className="scan-result-panel scan-result-panel--warning-verdict">
      <div className="warning-result-header">
        <div>
          <p className="warning-result-eyebrow">Threat type</p>
          <h3 className="warning-result-title">{title}</h3>
        </div>
        <span className="warning-status-pill">{statusPill}</span>
      </div>
      <div className="warning-metrics-block">
        <ScoreMetric label="Risk Score" value={riskScore} tone="risk" riskLevel="medium" />
        <ScoreMetric label="Detection Confidence" value={confidence} tone="confidence" />
      </div>
      <VerdictResultBody
        riskLevel="medium"
        indicators={indicators}
        explanation={explanation}
        recommendedAction={recommendedAction}
        linkDetails={linkDetails}
      >
        {children}
      </VerdictResultBody>
    </div>
  )

}

const sampleThreats = [
  {
    id: 1,
    title: "Fake Bank Email",
    preview: "URGENT: Your account has been suspended...",
    message:
      "URGENT: Your Chase Bank account has been suspended due to suspicious activity. Click here immediately to verify your identity and restore access: http://chase-secure-verify.com/login. If you don't verify within 24 hours, your account will be permanently closed. Chase Bank Security Team",
  },
  {
    id: 2,
    title: "Prize Scam",
    preview: "Congratulations! You've won $1,000,000...",
    message:
      "Congratulations! You've been selected as the winner of our international lottery! You've won $1,000,000 USD! To claim your prize, send your full name, address, bank account details, and a processing fee of $500. Reply urgently as this offer expires in 48 hours!",
  },
  {
    id: 3,
    title: "PayPal Verification",
    preview: "Your PayPal account requires immediate verification...",
    message:
      "Dear Valued Customer, We've detected unusual login activity on your PayPal account. Please verify immediately: http://paypal-secure-update.net/verify. Failure to verify within 12 hours will result in permanent suspension. PayPal Security Team",
  },
]

const heroPerks = ["Intercept before open", "No signup", "Instant verdict"]

const heroStats = [
  { value: "Real-Time", label: "AI Analysis", icon: Sparkles },
  { value: "24/7", label: "Digital Protection", icon: ShieldCheck },
  { value: "< 2 sec", label: "Scan Response Time", icon: Timer },
]

const navItems = [
  { id: "dashboard", icon: LayoutDashboard, label: "Home" },
  { id: "shield", icon: ShieldCheck, label: "Shield" },
  { id: "scanner", icon: MessageSquare, label: "Scanner" },
  { id: "links", icon: Link2, label: "Links" },
]

const TAB_IDS = ["dashboard", "shield", "scanner", "links"] as const
type TabId = (typeof TAB_IDS)[number]

function isTabId(value: string): value is TabId {
  return (TAB_IDS as readonly string[]).includes(value)
}

const pipelineSteps = [
  { id: "input", lines: ["Input Received"] },
  { id: "pattern", lines: ["Pattern Detection"] },
  { id: "social", lines: ["Social Engineering", "Analysis"], featured: true },
  { id: "risk", lines: ["Risk Classification"] },
  { id: "final", lines: ["Final", "Recommendation"] },
]

function AnalysisPipelineView({
  pipelineStep,
  isRunning,
}: {
  pipelineStep: number
  isRunning: boolean
}) {
  if (pipelineStep < 0) return null

  return (
    <div className="analysis-pipeline">
      <p className="analysis-pipeline-title">Analysis pipeline</p>
      <div className="analysis-pipeline-scroll">
        <div
          className="analysis-pipeline-stepper"
          style={
            {
              "--pipeline-fill": `${(pipelineStep / (pipelineSteps.length - 1)) * 100}%`,
            } as CSSProperties
          }
        >
          <div className="analysis-pipeline-line-track" aria-hidden>
            <span className="analysis-pipeline-line-fill" />
          </div>
          <div className="analysis-pipeline-steps">
            {pipelineSteps.map((step, index) => {
              const isComplete = index <= pipelineStep
              const isActive =
                isRunning &&
                index === Math.min(pipelineStep + 1, pipelineSteps.length - 1) &&
                !isComplete
              return (
                <div key={step.id} className="analysis-pipeline-step">
                  <span
                    className={`analysis-pipeline-node ${isComplete ? "analysis-pipeline-node--done" : ""} ${isActive ? "analysis-pipeline-node--active" : ""}`}
                  >
                    {isComplete ? (
                      <Check className="analysis-pipeline-check" strokeWidth={3} />
                    ) : isActive ? (
                      <span className="analysis-pipeline-node-pulse" />
                    ) : null}
                  </span>
                  <p
                    className={`analysis-pipeline-label ${isComplete ? "analysis-pipeline-label--done" : ""} ${isActive ? "analysis-pipeline-label--active" : ""}`}
                  >
                    {step.lines.map((line) => (
                      <span key={line} className="analysis-pipeline-label-line">
                        {line}
                      </span>
                    ))}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export function GhostModeDashboard() {
  const [activeTab, setActiveTab] = useState("dashboard")
  const [message, setMessage] = useState("")
  const [linkUrl, setLinkUrl] = useState("")
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isCheckingLink, setIsCheckingLink] = useState(false)
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [linkResult, setLinkResult] = useState<LinkCheckResult | null>(null)
  const [linkVerdict, setLinkVerdict] = useState<UrlVerdict | null>(null)
  const lastScannedUrlRef = useRef("")
  const [pipelineStep, setPipelineStep] = useState(-1)
  const [linkPipelineStep, setLinkPipelineStep] = useState(-1)
  const [scanError, setScanError] = useState<string | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const hash = window.location.hash.replace("#", "")
    if (isTabId(hash)) {
      setActiveTab(hash)
    }

    const onPopState = (event: PopStateEvent) => {
      const tab = (event.state as { tab?: string } | null)?.tab
      if (tab && isTabId(tab)) {
        setActiveTab(tab)
      } else {
        setActiveTab("dashboard")
      }
      mainRef.current?.scrollTo({ top: 0, behavior: "smooth" })
    }

    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [])

  const handleNavClick = (tabId: string) => {
    setActiveTab(tabId)
    if (typeof window !== "undefined") {
      const url = tabId === "dashboard" ? window.location.pathname : `${window.location.pathname}#${tabId}`
      window.history.pushState({ tab: tabId }, "", url)
    }
    requestAnimationFrame(() => {
      mainRef.current?.scrollTo({ top: 0, behavior: "smooth" })
    })
  }

  const handleBack = () => handleNavClick("dashboard")

  const loadSampleThreat = (sample: (typeof sampleThreats)[0]) => {
    handleNavClick("scanner")
    setMessage(sample.message)
    setAnalysisResult(null)
    setPipelineStep(-1)
  }

  const runPipelineAnimation = async (setStep: (step: number) => void) => {
    setStep(0)
    for (let i = 1; i < pipelineSteps.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, 380))
      setStep(i)
    }
  }

  const getRiskColor = (score: number) => {
    if (score >= 70) return "text-destructive"
    if (score >= 40) return "text-warning"
    return "text-primary"
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "safe":
        return <Badge className="bg-primary/20 text-primary border-primary/30">Safe</Badge>
      case "suspicious":
        return <Badge className="bg-warning/20 text-warning border-warning/30">Suspicious</Badge>
      case "dangerous":
        return <Badge className="bg-destructive/20 text-destructive border-destructive/30">Dangerous</Badge>
      default:
        return null
    }
  }

  const analyzeMessage = async () => {
    if (!message.trim()) return
    setIsAnalyzing(true)
    setAnalysisResult(null)
    setScanError(null)
    setPipelineStep(0)

    try {
      const [result] = await Promise.all([
        analyzeMessageApi(message),
        runPipelineAnimation(setPipelineStep),
      ])
      setAnalysisResult(result)
    } catch (error) {
      const detail =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Could not reach the analysis API. Is the backend running?"
      setScanError(detail)
      setPipelineStep(-1)
    } finally {
      setIsAnalyzing(false)
    }
  }

  const checkLink = useCallback(async () => {
    if (!linkUrl.trim() || !looksLikeUrl(linkUrl)) return
    const normalized = normalizeUrlInput(linkUrl.trim())
    setIsCheckingLink(true)
    setLinkResult(null)
    setLinkVerdict(null)
    setLinkError(null)
    setLinkPipelineStep(0)

    try {
      const [verdict] = await Promise.all([
        analyzeUrlVerdict(normalized),
        runPipelineAnimation(setLinkPipelineStep),
      ])
      lastScannedUrlRef.current = normalized
      setLinkVerdict(verdict)
      setLinkResult({
        url: verdict.url,
        status: verdict.status,
        riskAssessment:
          verdict.level === "danger" ? "High Risk" : verdict.level === "caution" ? "Medium Risk" : "Low Risk",
        riskScore: verdict.riskScore,
        confidence: verdict.confidence,
        spoofDetection: verdict.spoofDetection,
        flags: verdict.indicators,
        explanation: verdict.explanation,
        recommendedAction: verdict.recommendedAction,
      })
    } catch (error) {
      const detail =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Could not reach the analysis API. Is the backend running?"
      setLinkError(detail)
      setLinkPipelineStep(-1)
    } finally {
      setIsCheckingLink(false)
    }
  }, [linkUrl])

  useEffect(() => {
    if (activeTab !== "links" || !linkUrl.trim() || !looksLikeUrl(linkUrl)) return
    const normalized = normalizeUrlInput(linkUrl.trim())
    if (normalized === lastScannedUrlRef.current) return
    const timer = window.setTimeout(() => {
      if (!isCheckingLink) void checkLink()
    }, 900)
    return () => window.clearTimeout(timer)
  }, [linkUrl, activeTab, isCheckingLink, checkLink])

  const threatPulseTitle = () => {
    if (isAnalyzing || isCheckingLink) return "Analyzing…"
    if (analysisResult) return analysisResult.threatType
    if (linkResult) return linkResult.riskAssessment
    return "Standby"
  }

  const threatPulseDetail = () => {
    if (analysisResult) return `Risk ${analysisResult.riskScore}% · confidence ${analysisResult.confidence}%`
    if (linkResult) return `Link marked ${linkResult.status}`
    return "Run a scan to populate the pulse"
  }

  return (
    <div className="min-h-screen bg-background grid-pattern flex flex-col">
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3">
            {activeTab !== "dashboard" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleBack}
                className="shrink-0 gap-1.5 border-border/60 bg-card/40 text-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            )}
            <button
              type="button"
              onClick={() => handleNavClick("dashboard")}
              className="flex items-center gap-2.5 shrink-0"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 ring-1 ring-primary/40">
                <Shield className="h-5 w-5 text-primary" />
              </div>
            <div>
              <span className="block text-base font-bold leading-none">
                GhostMode<span className="text-primary">AI</span>
              </span>
              <span className="mt-0.5 block text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                Threat detection
              </span>
            </div>
            </button>
          </div>
          <nav className="flex w-full gap-0 overflow-x-auto border-t border-border/40 pt-2 sm:ml-auto sm:w-auto sm:border-t-0 sm:pt-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`nav-tab flex items-center gap-1.5 whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === item.id
                    ? "nav-tab-active text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main ref={mainRef} className="flex-1">
        <div
          className={`mx-auto px-4 sm:px-6 ${
            activeTab === "dashboard" ? "max-w-6xl py-10 sm:py-14" : "max-w-5xl py-8 sm:py-10"
          }`}
        >
          {activeTab === "dashboard" && (
            <section className="hero-ambient relative grid min-h-[calc(100vh-11rem)] items-center gap-10 lg:grid-cols-2 lg:gap-14">
              <div className="relative z-10 space-y-8">
                <div className="space-y-3">
                  <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.25rem] lg:leading-[1.05]">
                    <span className="block text-foreground">Stay Ahead of</span>
                    <span className="ghost-glow-text mt-2 block">Threats</span>
                  </h1>
                  <p className="hero-tagline text-base font-semibold tracking-wide sm:text-lg">
                    <span className="text-primary">Detect.</span>{" "}
                    <span className="text-foreground/90">Defend.</span>{" "}
                    <span className="text-primary">Decide.</span>
                  </p>
                </div>
                <p className="max-w-md text-lg text-muted-foreground">
                  Spot phishing, scams, and shady links before you reply or click.
                </p>
                <ul className="flex flex-wrap gap-x-8 gap-y-3">
                  {heroPerks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CircleCheck className="h-4 w-4 shrink-0 text-primary" strokeWidth={2} />
                      {perk}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="verdict-hub relative z-10">
                <div className="verdict-hub-inner space-y-5 p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div className="verdict-live-pill inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                      </span>
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-primary">Live</span>
                    </div>
                    <Activity
                      className={`h-4 w-4 text-primary/70 ${isAnalyzing || isCheckingLink ? "animate-pulse" : ""}`}
                    />
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Current verdict</p>
                    <p
                      className={`text-2xl font-bold tracking-tight sm:text-[1.65rem] ${
                        isAnalyzing || isCheckingLink ? "verdict-shimmer text-muted-foreground" : "text-foreground"
                      }`}
                    >
                      {isAnalyzing || isCheckingLink
                        ? "Analyzing…"
                        : analysisResult || linkResult
                          ? threatPulseTitle()
                          : "Ready to scan"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {(analysisResult || linkResult) && !isAnalyzing && !isCheckingLink
                        ? threatPulseDetail()
                        : "Pick a channel below to start."}
                    </p>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleNavClick("shield")}
                      className="action-tile action-tile-primary group/tile text-left sm:col-span-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="action-tile-icon">
                            <MousePointerClick className="h-5 w-5" />
                          </span>
                          <span>
                            <span className="block text-sm font-semibold">Link Shield</span>
                            <span className="block text-xs opacity-80">Intercept before you open</span>
                          </span>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover/tile:translate-x-0.5" />
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavClick("scanner")}
                      className="action-tile action-tile-ghost group/tile text-left"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="action-tile-icon">
                            <MessageSquare className="h-5 w-5" />
                          </span>
                          <span>
                            <span className="block text-sm font-semibold">Message</span>
                            <span className="block text-xs opacity-80">Paste text</span>
                          </span>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover/tile:translate-x-0.5" />
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNavClick("links")}
                      className="action-tile action-tile-ghost group/tile text-left"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="action-tile-icon">
                            <Link2 className="h-5 w-5" />
                          </span>
                          <span>
                            <span className="block text-sm font-semibold">Links</span>
                            <span className="block text-xs text-muted-foreground">Auto-scan URL</span>
                          </span>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/tile:translate-x-0.5" />
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              <div className="relative z-10 col-span-full mt-6 flex w-full flex-wrap items-center justify-center gap-4 sm:gap-6 md:gap-8 lg:mt-8">
                {heroStats.map((stat) => (
                  <div key={stat.label} className="hero-stat group">
                    <span className="hero-stat-icon">
                      <stat.icon className="h-5 w-5 text-primary" strokeWidth={2} />
                    </span>
                    <div>
                      <p className="hero-stat-value">{stat.value}</p>
                      <p className="hero-stat-label">{stat.label}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === "shield" && <LinkShieldPanel />}

          {activeTab === "scanner" && (
            <section className="mx-auto max-w-2xl space-y-6">
              <div className="text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                  <h2 className="text-2xl font-bold">Scanner</h2>
                  <AiPoweredBadge />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">Paste a suspicious message below</p>
              </div>
              <Card className="border-border/70 bg-card/80 shadow-lg shadow-black/20 backdrop-blur-sm">
                <CardContent className="space-y-4 p-5">
                  <Textarea
                    placeholder="Paste suspicious email, SMS, or chat…"
                    className="min-h-[120px] resize-none border-border/50 bg-input/80 text-sm"
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value)
                      if (scanError) setScanError(null)
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    {sampleThreats.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => loadSampleThreat(s)}
                        className="rounded-full border border-border/60 bg-secondary/40 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-4">
                    <p className="font-mono text-xs text-muted-foreground">
                      {message.length} {message.length === 1 ? "character" : "characters"}
                    </p>
                    <Button
                      onClick={analyzeMessage}
                      disabled={isAnalyzing || !message.trim()}
                      className="shrink-0 gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      {isAnalyzing ? (
                        <>
                          <Zap className="h-4 w-4 animate-pulse" />
                          Scanning…
                        </>
                      ) : (
                        <>
                          <Search className="h-4 w-4" />
                          Scan with GhostMode
                        </>
                      )}
                    </Button>
                  </div>
                  <AnalysisPipelineView pipelineStep={pipelineStep} isRunning={isAnalyzing} />

                  {scanError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                      <p className="font-medium">Analysis failed</p>
                      <p className="mt-1 text-destructive/90">{scanError}</p>
                    </div>
                  )}

                  {analysisResult && (
                    <ScanResultPanel
                      title={analysisResult.threatType}
                      riskScore={analysisResult.riskScore}
                      confidence={analysisResult.confidence}
                      getRiskColor={getRiskColor}
                      explanation={analysisResult.explanation}
                      recommendedAction={analysisResult.recommendedAction}
                      indicators={analysisResult.indicators}
                    >
                      {analysisResult.riskScore >= 70 && (
                        <>
                          <div className="flex flex-wrap gap-1.5">
                            {analysisResult.indicators.map((ind, i) => (
                              <Badge key={i} variant="outline" className="danger-signal-badge text-xs">
                                {ind}
                              </Badge>
                            ))}
                          </div>
                          <p className="danger-detail-text text-sm">{analysisResult.explanation}</p>
                          <div className="danger-action-box">
                            <AlertTriangle className="danger-action-icon" strokeWidth={2.25} aria-hidden />
                            <p className="danger-action-text">{analysisResult.recommendedAction}</p>
                          </div>
                        </>
                      )}
                    </ScanResultPanel>
                  )}
                </CardContent>
              </Card>
            </section>
          )}

          {activeTab === "links" && (
            <section className="mx-auto max-w-2xl space-y-6">
              <div className="text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                  <h2 className="text-2xl font-bold">Link analyzer</h2>
                  <AiPoweredBadge />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Paste a URL — GhostMode scans automatically. For any link on the web, use{" "}
                  <button
                    type="button"
                    className="text-primary underline-offset-2 hover:underline"
                    onClick={() => handleNavClick("shield")}
                  >
                    Link Shield
                  </button>
                  .
                </p>
              </div>
              <Card className="border-border/70 bg-card/80 shadow-lg shadow-black/20 backdrop-blur-sm">
                <CardContent className="space-y-4 p-5">
                  <Input
                    placeholder="https://…"
                    className="border-border/50 bg-input/80 font-mono text-sm"
                    value={linkUrl}
                    onChange={(e) => {
                      setLinkUrl(e.target.value)
                      setLinkResult(null)
                      setLinkVerdict(null)
                      lastScannedUrlRef.current = ""
                      if (linkError) setLinkError(null)
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "Phishing demo", url: "https://chase-secure-verify.com/login" },
                      { label: "Shortener", url: "https://bit.ly/suspicious-offer" },
                      { label: "Safe", url: "https://www.google.com" },
                    ].map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        onClick={() => {
                          setLinkUrl(sample.url)
                          lastScannedUrlRef.current = ""
                        }}
                        className="rounded-full border border-border/60 bg-secondary/40 px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-4">
                    <p className="font-mono text-xs text-muted-foreground">
                      {linkUrl.length} {linkUrl.length === 1 ? "character" : "characters"}
                    </p>
                    <Button
                      onClick={checkLink}
                      disabled={isCheckingLink || !linkUrl.trim()}
                      className="shrink-0 gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      {isCheckingLink ? (
                        <>
                          <Zap className="h-4 w-4 animate-pulse" />
                          Checking…
                        </>
                      ) : (
                        <>
                          <Search className="h-4 w-4" />
                          Check with GhostMode
                        </>
                      )}
                    </Button>
                  </div>
                  <AnalysisPipelineView pipelineStep={linkPipelineStep} isRunning={isCheckingLink} />

                  {linkError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                      <p className="font-medium">Link check failed</p>
                      <p className="mt-1 text-destructive/90">{linkError}</p>
                    </div>
                  )}

                  {linkResult && (
                    <ScanResultPanel
                      variant="link"
                      title={
                        linkResult.status === "dangerous"
                          ? "High-Risk URL"
                          : linkResult.status === "suspicious"
                            ? "Suspicious URL"
                            : "Low Risk URL"
                      }
                      riskScore={linkResult.riskScore}
                      confidence={linkResult.confidence}
                      getRiskColor={getRiskColor}
                      explanation={linkResult.explanation}
                      recommendedAction={linkResult.recommendedAction}
                      indicators={linkResult.flags}
                      linkDetails={
                        linkResult.riskScore >= 70
                          ? undefined
                          : { url: linkResult.url, spoofDetection: linkResult.spoofDetection }
                      }
                    >
                      {linkResult.riskScore >= 70 && (
                        <>
                          <p className="danger-link-url">{linkResult.url}</p>
                          <p className="danger-detail-text text-sm">
                            Spoof: <span>{linkResult.spoofDetection}</span>
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {linkResult.flags.map((flag, i) => (
                              <Badge key={i} variant="outline" className="danger-signal-badge text-xs">
                                {flag}
                              </Badge>
                            ))}
                          </div>
                          <div className="danger-action-box">
                            <AlertTriangle className="danger-action-icon" strokeWidth={2.25} aria-hidden />
                            <p className="danger-action-text">{linkResult.recommendedAction}</p>
                          </div>
                        </>
                      )}
                    </ScanResultPanel>
                  )}

                  {linkVerdict && !isCheckingLink && (
                    <UrlWarningPanel
                      verdict={linkVerdict}
                      proceedLabel={linkVerdict.autoOpenSafe ? "Open link" : "Continue to site"}
                      onProceed={() => {
                        window.open(linkVerdict.url, "_blank", "noopener,noreferrer")
                      }}
                      onCancel={() => {
                        setLinkVerdict(null)
                        setLinkResult(null)
                        lastScannedUrlRef.current = ""
                      }}
                      cancelLabel="Clear"
                    />
                  )}
                </CardContent>
              </Card>
            </section>
          )}
        </div>
      </main>

      <footer className="mt-auto border-t border-border/50 py-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            <span>© {new Date().getFullYear()} GhostModeAI · Safer inboxes</span>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs">
            <button type="button" onClick={() => handleNavClick("shield")} className="hover:text-primary transition-colors">
              Shield
            </button>
            <button type="button" onClick={() => handleNavClick("scanner")} className="hover:text-primary transition-colors">
              Scanner
            </button>
            <button type="button" onClick={() => handleNavClick("links")} className="hover:text-primary transition-colors">
              Links
            </button>
            <button type="button" onClick={() => handleNavClick("dashboard")} className="hover:text-primary transition-colors">
              Home
            </button>
          </div>
        </div>
      </footer>
    </div>
  )
}
