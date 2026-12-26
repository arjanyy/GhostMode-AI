const DEFAULT_API = "http://127.0.0.1:8000"
const CACHE_TTL_MS = 5 * 60 * 1000
const cache = new Map()

async function getApiBase() {
  const stored = await chrome.storage.sync.get(["apiBase"])
  return (stored.apiBase || DEFAULT_API).replace(/\/$/, "")
}

function cacheKey(url) {
  return url.toLowerCase()
}

function heuristicVerdict(url) {
  const lower = url.toLowerCase()
  let riskScore = 15
  const indicators = []

  if (["bit.ly", "tinyurl", "t.co", "goo.gl"].some((d) => lower.includes(d))) {
    riskScore += 30
    indicators.push("URL shortener detected")
  }
  if (["login", "verify", "secure", "account", "signin", "bank"].some((w) => lower.includes(w))) {
    riskScore += 25
    indicators.push("Suspicious path keywords")
  }
  if (["amaz0n", "paypa1", "g00gle", "-secure-", "-verify", "chase-"].some((p) => lower.includes(p))) {
    riskScore += 35
    indicators.push("Possible typosquatting")
  }
  if (!lower.startsWith("https://")) {
    riskScore += 20
    indicators.push("Non-HTTPS URL")
  }
  if (/chase|paypal|amazon|apple/.test(lower) && !/\.(chase|paypal|amazon|apple)\.com/.test(lower)) {
    riskScore += 30
    indicators.push("Brand name on unofficial domain")
  }

  riskScore = Math.min(100, riskScore)
  const level = riskScore >= 70 ? "danger" : riskScore >= 40 ? "caution" : "safe"

  return {
    url,
    level,
    riskScore,
    title:
      level === "danger"
        ? "Do not open this link"
        : level === "caution"
          ? "Proceed with caution"
          : "Link looks safe",
    headline:
      level === "danger"
        ? `High risk (${riskScore}%)`
        : level === "caution"
          ? `Suspicious (${riskScore}%)`
          : `Low risk (${riskScore}%)`,
    indicators: indicators.length ? indicators : ["No immediate threats detected"],
    explanation:
      level === "danger"
        ? "This URL shows strong phishing indicators. Do not enter credentials."
        : level === "caution"
          ? "This URL has suspicious traits. Verify before opening."
          : "No strong threats detected in the URL structure.",
    recommendedAction:
      level === "danger"
        ? "Do not open. Report as phishing if unexpected."
        : level === "caution"
          ? "Verify with the sender before proceeding."
          : "You may proceed with normal caution.",
    shouldBlock: level === "danger",
    autoOpenSafe: level === "safe",
  }
}

function buildVerdict(url, data) {
  const riskScore = Math.round(data.risk_score)
  const level = riskScore >= 70 ? "danger" : riskScore >= 40 ? "caution" : "safe"
  return {
    url,
    level,
    riskScore,
    title:
      level === "danger"
        ? "Do not open this link"
        : level === "caution"
          ? "Proceed with caution"
          : "Link looks safe",
    headline:
      level === "danger"
        ? `High risk (${riskScore}%)`
        : level === "caution"
          ? `Suspicious (${riskScore}%)`
          : `Low risk (${riskScore}%)`,
    indicators: data.detected_signals?.length ? data.detected_signals : ["No immediate threats detected"],
    explanation: data.explanation,
    recommendedAction: data.recommendation,
    shouldBlock: level === "danger",
    autoOpenSafe: level === "safe",
  }
}

async function analyzeUrl(url) {
  const key = cacheKey(url)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.verdict

  let verdict
  try {
    const apiBase = await getApiBase()
    const response = await fetch(`${apiBase}/analyze/url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })

    if (response.ok) {
      const data = await response.json()
      verdict = buildVerdict(url, data)
    } else {
      verdict = heuristicVerdict(url)
    }
  } catch {
    verdict = heuristicVerdict(url)
  }

  cache.set(key, { at: Date.now(), verdict })
  return verdict
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "ANALYZE_URL") {
    analyzeUrl(message.url)
      .then((verdict) => sendResponse({ ok: true, verdict }))
      .catch((err) => sendResponse({ ok: false, error: err.message || "Analysis failed" }))
    return true
  }
})
