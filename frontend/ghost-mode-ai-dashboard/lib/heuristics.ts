import type { BackendAnalyzeResponse, BackendThreatType } from "./types"

export function analyzeTextLocally(text: string): BackendAnalyzeResponse {
  const lower = text.toLowerCase()
  const urlMatch = text.match(/https?:\/\/[^\s<>"']+|www\.[^\s<>"']+/i)
  const url = urlMatch?.[0] ?? ""

  const suspiciousKeywords = [
    "urgent",
    "password",
    "click here",
    "verify",
    "account",
    "suspended",
    "winner",
    "prize",
    "immediately",
    "bank",
    "security",
  ]
  const foundKeywords = suspiciousKeywords.filter((kw) => lower.includes(kw))
  const hasLinks = /https?:\/\/|www\./i.test(text)
  const hasUrgency = /urgent|immediately|now|asap|hours|limited/i.test(text)
  const hasSuspiciousPatterns = /verify.*account|update.*password|click.*link|suspended|winner|lottery/i.test(
    text
  )
  const hasMoney = /\$[\d,]+|prize|win|lottery|reward/i.test(text)
  const requestsPii = /bank.*account|ssn|social.*security|credit.*card|password/i.test(text)

  let riskScore = 10
  if (foundKeywords.length) riskScore += foundKeywords.length * 12
  if (hasLinks) riskScore += 20
  if (hasUrgency) riskScore += 18
  if (hasSuspiciousPatterns) riskScore += 25
  if (hasMoney) riskScore += 15
  if (requestsPii) riskScore += 20

  if (url) {
    const urlLower = url.toLowerCase()
    if (["bit.ly", "tinyurl", "t.co", "goo.gl"].some((d) => urlLower.includes(d))) {
      riskScore += 30
    }
    if (["login", "verify", "secure", "account", "bank"].some((w) => urlLower.includes(w))) {
      riskScore += 25
    }
    if (["amaz0n", "paypa1", "g00gle", "-secure-", "-verify"].some((p) => urlLower.includes(p))) {
      riskScore += 35
    }
    if (!urlLower.startsWith("https://")) riskScore += 20
    if (/chase|paypal|amazon/.test(urlLower) && !/\.(chase|paypal|amazon)\.com/.test(urlLower)) {
      riskScore += 30
    }
  }

  riskScore = Math.min(100, riskScore)

  const detected_signals: string[] = []
  if (foundKeywords.length) detected_signals.push(`${foundKeywords.length} suspicious keywords`)
  if (hasLinks) detected_signals.push("External links detected")
  if (hasUrgency) detected_signals.push("Creates false urgency")
  if (hasSuspiciousPatterns) detected_signals.push("Matches phishing patterns")
  if (url && riskScore >= 40) detected_signals.push("Suspicious URL structure")
  if (!detected_signals.length) detected_signals.push("No immediate threats detected")

  let threat_type: BackendThreatType = "clean"
  let explanation =
    "No strong threat indicators were found, but unexpected messages should still be verified when they ask you to act."
  let recommendation = "No urgent action needed; stay alert for follow-up requests."

  if (riskScore >= 70) {
    threat_type = hasLinks || url ? "suspicious_links" : "phishing"
    explanation =
      "Multiple phishing or scam indicators were detected. Do not click links or share personal information."
    recommendation =
      "Do not interact. Report as spam/phishing and verify through official channels."
  } else if (riskScore >= 40) {
    threat_type = hasLinks || url ? "suspicious_links" : "manipulation"
    explanation =
      "Elevated risk patterns were detected. Treat sender and links with caution until independently verified."
    recommendation =
      "Verify the sender through a trusted channel before clicking links or sharing information."
  }

  return {
    risk_score: riskScore,
    threat_type,
    detected_signals,
    explanation,
    recommendation,
  }
}
