export type BackendThreatType =
  | "clean"
  | "phishing"
  | "scam"
  | "manipulation"
  | "toxic"
  | "suspicious_links"
  | "mixed"
  | "unknown"

export interface BackendAnalyzeResponse {
  risk_score: number
  threat_type: BackendThreatType
  detected_signals: string[]
  explanation: string
  recommendation: string
}

export interface AnalysisResult {
  riskScore: number
  threatType: string
  confidence: number
  indicators: string[]
  explanation: string
  recommendedAction: string
}

export interface LinkCheckResult {
  url: string
  status: "safe" | "suspicious" | "dangerous"
  riskAssessment: string
  riskScore: number
  confidence: number
  spoofDetection: string
  flags: string[]
  explanation: string
  recommendedAction: string
}
