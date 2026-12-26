import { analyzeTextLocally } from "./heuristics"
import { buildUrlVerdict, verdictToLinkResult, type UrlVerdict } from "./verdict"
import { normalizeUrlInput } from "./url-utils"
import type {
  AnalysisResult,
  BackendAnalyzeResponse,
  BackendThreatType,
  LinkCheckResult,
} from "./types"

export type { UrlVerdict }
export { buildUrlVerdict, verdictToLinkResult }

export type { AnalysisResult, BackendAnalyzeResponse, BackendThreatType, LinkCheckResult }

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "")

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message)
    this.name = "ApiError"
  }
}

const THREAT_TYPE_LABELS: Record<BackendThreatType, string> = {
  clean: "Low Risk Communication",
  phishing: "High-Risk Phishing",
  scam: "Scam Attempt",
  manipulation: "Social Engineering",
  toxic: "Harmful Content",
  suspicious_links: "Suspicious Links",
  mixed: "Mixed Threats",
  unknown: "Unknown Threat",
}

function estimateConfidence(riskScore: number, signalCount: number): number {
  const base = 55 + riskScore * 0.35 + Math.min(signalCount, 6) * 4
  return Math.min(98, Math.round(base))
}

function linkStatusFromScore(riskScore: number): LinkCheckResult["status"] {
  if (riskScore >= 70) return "dangerous"
  if (riskScore >= 40) return "suspicious"
  return "safe"
}

function riskAssessmentLabel(riskScore: number): string {
  if (riskScore >= 70) return "High Risk"
  if (riskScore >= 40) return "Medium Risk"
  return "Low Risk"
}

function spoofDetectionFromSignals(signals: string[]): string {
  const joined = signals.join(" ").toLowerCase()
  if (/typosquat|spoof|impersonat|mimic|fake domain/.test(joined)) return "Spoof detected"
  if (/suspicious link|phishing|malicious url/.test(joined)) return "Possible mimic"
  return "None"
}

async function postAnalyze(text: string): Promise<BackendAnalyzeResponse> {
  try {
    const response = await fetch(`${API_BASE}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    })

    if (response.ok) {
      return response.json() as Promise<BackendAnalyzeResponse>
    }

    // Backend down, wrong port, Gemini quota, etc. — still return a scan result.
    if (response.status === 0 || response.status >= 500 || response.status === 503) {
      return analyzeTextLocally(text)
    }

    let detail = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { detail?: string | { msg?: string }[] }
      if (typeof body.detail === "string") {
        detail = body.detail
      } else if (Array.isArray(body.detail) && body.detail[0]?.msg) {
        detail = body.detail[0].msg
      }
    } catch {
      /* use default detail */
    }

    if (response.status === 422) {
      throw new ApiError(detail, response.status)
    }

    return analyzeTextLocally(text)
  } catch (error) {
    if (error instanceof ApiError) throw error
    return analyzeTextLocally(text)
  }
}

export function mapAnalyzeResponse(data: BackendAnalyzeResponse): AnalysisResult {
  const riskScore = Math.round(data.risk_score)
  const indicators =
    data.detected_signals.length > 0 ? data.detected_signals : ["No immediate threats detected"]

  return {
    riskScore,
    threatType: THREAT_TYPE_LABELS[data.threat_type] ?? THREAT_TYPE_LABELS.unknown,
    confidence: estimateConfidence(riskScore, indicators.length),
    indicators,
    explanation: data.explanation,
    recommendedAction: data.recommendation,
  }
}

export function mapLinkAnalyzeResponse(url: string, data: BackendAnalyzeResponse): LinkCheckResult {
  const riskScore = Math.round(data.risk_score)
  const status = linkStatusFromScore(riskScore)
  const flags =
    data.detected_signals.length > 0 ? data.detected_signals : ["No immediate threats detected"]

  return {
    url,
    status,
    riskAssessment: riskAssessmentLabel(riskScore),
    riskScore,
    confidence: estimateConfidence(riskScore, flags.length),
    spoofDetection: spoofDetectionFromSignals(flags),
    flags,
    explanation: data.explanation,
    recommendedAction: data.recommendation,
  }
}

export async function analyzeMessage(text: string): Promise<AnalysisResult> {
  try {
    const data = await postAnalyze(text.trim())
    return mapAnalyzeResponse(data)
  } catch {
    return mapAnalyzeResponse(analyzeTextLocally(text))
  }
}

async function postAnalyzeUrl(url: string): Promise<BackendAnalyzeResponse> {
  const normalized = normalizeUrlInput(url)
  try {
    const response = await fetch(`${API_BASE}/analyze/url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: normalized }),
    })

    if (response.ok) {
      return response.json() as Promise<BackendAnalyzeResponse>
    }

    if (response.status === 0 || response.status >= 500 || response.status === 503) {
      const prompt = `Analyze this URL for phishing, malware, typosquatting, and other security risks. URL: ${normalized}`
      return analyzeTextLocally(prompt)
    }

    let detail = `Request failed (${response.status})`
    try {
      const body = (await response.json()) as { detail?: string | { msg?: string }[] }
      if (typeof body.detail === "string") detail = body.detail
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) detail = body.detail[0].msg
    } catch {
      /* use default */
    }

    if (response.status === 422) throw new ApiError(detail, response.status)

    const prompt = `Analyze this URL for phishing, malware, typosquatting, and other security risks. URL: ${normalized}`
    return analyzeTextLocally(prompt)
  } catch (error) {
    if (error instanceof ApiError) throw error
    const prompt = `Analyze this URL for phishing, malware, typosquatting, and other security risks. URL: ${normalized}`
    return analyzeTextLocally(prompt)
  }
}

export async function analyzeUrlVerdict(url: string): Promise<UrlVerdict> {
  const normalized = normalizeUrlInput(url.trim())
  const data = await postAnalyzeUrl(normalized)
  return buildUrlVerdict(normalized, data)
}

export async function analyzeLink(url: string): Promise<LinkCheckResult> {
  const verdict = await analyzeUrlVerdict(url)
  return verdictToLinkResult(verdict)
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/health`, { method: "GET" })
    return response.ok
  } catch {
    return false
  }
}
