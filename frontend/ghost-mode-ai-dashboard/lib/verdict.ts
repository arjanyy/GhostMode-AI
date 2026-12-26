import type { BackendAnalyzeResponse, LinkCheckResult } from "./types"

export type VerdictLevel = "safe" | "caution" | "danger"
export type LinkStatus = LinkCheckResult["status"]

export interface UrlVerdict {
  url: string
  level: VerdictLevel
  status: LinkStatus
  riskScore: number
  title: string
  headline: string
  indicators: string[]
  explanation: string
  recommendedAction: string
  confidence: number
  spoofDetection: string
  shouldBlock: boolean
  autoOpenSafe: boolean
}

function estimateConfidence(riskScore: number, signalCount: number): number {
  const base = 55 + riskScore * 0.35 + Math.min(signalCount, 6) * 4
  return Math.min(98, Math.round(base))
}

function linkStatusFromScore(riskScore: number): LinkStatus {
  if (riskScore >= 70) return "dangerous"
  if (riskScore >= 40) return "suspicious"
  return "safe"
}

function levelFromScore(riskScore: number): VerdictLevel {
  if (riskScore >= 70) return "danger"
  if (riskScore >= 40) return "caution"
  return "safe"
}

function spoofDetectionFromSignals(signals: string[]): string {
  const joined = signals.join(" ").toLowerCase()
  if (/typosquat|spoof|impersonat|mimic|fake domain/.test(joined)) return "Spoof detected"
  if (/suspicious link|phishing|malicious url/.test(joined)) return "Possible mimic"
  return "None"
}

function titleForLevel(level: VerdictLevel): string {
  if (level === "danger") return "Do not open this link"
  if (level === "caution") return "Proceed with caution"
  return "Link looks safe"
}

function headlineForLevel(level: VerdictLevel, riskScore: number): string {
  if (level === "danger") return `High risk (${riskScore}%) — blocked by GhostMode`
  if (level === "caution") return `Suspicious (${riskScore}%) — review before opening`
  return `Low risk (${riskScore}%) — safe to continue`
}

export function buildUrlVerdict(url: string, data: BackendAnalyzeResponse): UrlVerdict {
  const riskScore = Math.round(data.risk_score)
  const level = levelFromScore(riskScore)
  const status = linkStatusFromScore(riskScore)
  const indicators =
    data.detected_signals.length > 0 ? data.detected_signals : ["No immediate threats detected"]

  return {
    url,
    level,
    status,
    riskScore,
    title: titleForLevel(level),
    headline: headlineForLevel(level, riskScore),
    indicators,
    explanation: data.explanation,
    recommendedAction: data.recommendation,
    confidence: estimateConfidence(riskScore, indicators.length),
    spoofDetection: spoofDetectionFromSignals(indicators),
    shouldBlock: level === "danger",
    autoOpenSafe: level === "safe",
  }
}

export function verdictToLinkResult(verdict: UrlVerdict): LinkCheckResult {
  const riskAssessment =
    verdict.level === "danger" ? "High Risk" : verdict.level === "caution" ? "Medium Risk" : "Low Risk"

  return {
    url: verdict.url,
    status: verdict.status,
    riskAssessment,
    riskScore: verdict.riskScore,
    confidence: verdict.confidence,
    spoofDetection: verdict.spoofDetection,
    flags: verdict.indicators,
    explanation: verdict.explanation,
    recommendedAction: verdict.recommendedAction,
  }
}
