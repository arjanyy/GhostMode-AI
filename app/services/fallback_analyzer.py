import re
from urllib.parse import urlparse

from app.schemas import AnalyzeResponse, ThreatType

_URL_PATTERN = re.compile(r"https?://[^\s<>\"']+|www\.[^\s<>\"']+", re.I)
_SUSPICIOUS_SHORTENERS = ("bit.ly", "tinyurl.com", "t.co", "goo.gl", "short.link")
_TYPO_PATTERNS = ("amaz0n", "paypa1", "g00gle", "faceb00k", "micros0ft", "-secure-", "-verify")
_PATH_RISK_WORDS = ("login", "verify", "secure", "update", "account", "signin", "bank")


def _extract_primary_url(text: str) -> str | None:
    match = _URL_PATTERN.search(text)
    return match.group(0) if match else None


def _url_risk_signals(url: str) -> tuple[list[str], float]:
    """Return URL-specific signals and extra risk points."""
    signals: list[str] = []
    extra = 0.0
    lower = url.lower()

    if any(domain in lower for domain in _SUSPICIOUS_SHORTENERS):
        signals.append("URL shortener detected")
        extra += 30

    if any(pattern in lower for pattern in _TYPO_PATTERNS):
        signals.append("Possible typosquatting or brand impersonation")
        extra += 35

    if any(word in lower for word in _PATH_RISK_WORDS):
        signals.append("Suspicious path keywords (login/verify/secure)")
        extra += 25

    if not lower.startswith("https://"):
        signals.append("Non-HTTPS URL")
        extra += 20

    try:
        host = urlparse(url if "://" in url else f"https://{url}").netloc
        if host.count(".") >= 3:
            signals.append("Unusual subdomain structure")
            extra += 15
        if host and any(brand in host for brand in ("chase", "paypal", "amazon", "apple", "microsoft")):
            if not host.endswith(
                (".chase.com", ".paypal.com", ".amazon.com", ".apple.com", ".microsoft.com")
            ):
                signals.append("Brand name on non-official domain")
                extra += 30
    except ValueError:
        pass

    return signals, extra


def analyze_with_heuristics(text: str) -> AnalyzeResponse:
    """Rule-based analysis when Gemini is unavailable."""
    lower = text.lower()
    primary_url = _extract_primary_url(text)
    url_signals, url_risk = _url_risk_signals(primary_url) if primary_url else ([], 0.0)

    suspicious_keywords = [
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
    found_keywords = [kw for kw in suspicious_keywords if kw in lower]

    has_links = bool(re.search(r"https?://|www\.", text, re.I))
    has_urgency = bool(re.search(r"urgent|immediately|now|asap|hours|limited", lower))
    has_suspicious_patterns = bool(
        re.search(r"verify.*account|update.*password|click.*link|suspended|winner|lottery", lower)
    )
    has_money = bool(re.search(r"\$[\d,]+|prize|win|lottery|reward", lower))
    requests_pii = bool(
        re.search(r"bank.*account|ssn|social.*security|credit.*card|password", lower)
    )

    risk_score = 10.0
    if found_keywords:
        risk_score += len(found_keywords) * 12
    if has_links:
        risk_score += 20
    if has_urgency:
        risk_score += 18
    if has_suspicious_patterns:
        risk_score += 25
    if has_money:
        risk_score += 15
    if requests_pii:
        risk_score += 20
    risk_score += url_risk
    risk_score = min(100.0, risk_score)

    signals: list[str] = list(url_signals)
    if found_keywords:
        signals.append(f"Contains {len(found_keywords)} suspicious keywords")
    if has_links:
        signals.append("Contains external links")
    if has_urgency:
        signals.append("Creates false sense of urgency")
    if has_suspicious_patterns:
        signals.append("Matches known phishing patterns")
    if has_money:
        signals.append("References monetary rewards")
    if requests_pii:
        signals.append("Requests sensitive personal information")
    if not signals:
        signals.append("No immediate threats detected")

    if risk_score >= 70:
        threat_type = ThreatType.PHISHING
        explanation = (
            "This message shows multiple signs of phishing or scam activity, including "
            "pressure tactics, suspicious links, or requests for sensitive action."
        )
        recommendation = (
            "Do not click links or share personal information. Report as spam/phishing "
            "and verify any claims through official channels."
        )
    elif risk_score >= 40:
        threat_type = ThreatType.MANIPULATION
        explanation = (
            "Some manipulation or social-engineering patterns were detected. "
            "Treat the message with caution until the sender is verified."
        )
        recommendation = (
            "Verify the sender independently before acting. Avoid clicking embedded links."
        )
    else:
        threat_type = ThreatType.CLEAN
        explanation = (
            "No strong threat indicators were found, but unexpected messages should "
            "still be verified when they ask you to act."
        )
        recommendation = "No urgent action needed; stay alert for follow-up requests."

    if has_links and risk_score >= 40:
        threat_type = ThreatType.SUSPICIOUS_LINKS
    if has_money and risk_score >= 50:
        threat_type = ThreatType.SCAM

    return AnalyzeResponse(
        risk_score=risk_score,
        threat_type=threat_type,
        detected_signals=signals,
        explanation=explanation,
        recommendation=recommendation,
    )


def analyze_url_with_heuristics(url: str) -> AnalyzeResponse:
    """Fast URL-only analysis when Gemini is unavailable."""
    normalized = url if "://" in url else f"https://{url}"
    signals, url_risk = _url_risk_signals(normalized)
    risk_score = min(100.0, 15.0 + url_risk)

    lower = normalized.lower()
    if any(w in lower for w in _PATH_RISK_WORDS):
        if "Suspicious path keywords" not in " ".join(signals):
            signals.append("Login or verification path on suspicious host")

    if not signals:
        signals.append("No immediate threats detected")

    if risk_score >= 70:
        threat_type = ThreatType.PHISHING
        explanation = (
            "This URL shows strong signs of phishing or brand impersonation. "
            "The domain or path may mimic a trusted service to steal credentials."
        )
        recommendation = (
            "Do not open this link. Delete the message and report it if it claimed to be from your bank or a known brand."
        )
    elif risk_score >= 40:
        threat_type = ThreatType.SUSPICIOUS_LINKS
        explanation = (
            "This URL has suspicious characteristics such as an unusual domain, shortener, or risky path. "
            "Verify with the sender before opening."
        )
        recommendation = (
            "Confirm the link with the sender through a trusted channel before you proceed."
        )
    else:
        threat_type = ThreatType.CLEAN
        explanation = (
            "No strong URL threat indicators were found. Still be cautious with unexpected links."
        )
        recommendation = "You may proceed, but verify the sender if you were not expecting this link."

    return AnalyzeResponse(
        risk_score=risk_score,
        threat_type=threat_type,
        detected_signals=signals,
        explanation=explanation,
        recommendation=recommendation,
    )
