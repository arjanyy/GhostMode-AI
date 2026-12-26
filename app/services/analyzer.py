import logging

from google import genai
from google.genai import types
from google.genai.errors import APIError, ClientError

from app.config import Settings
from app.schemas import AnalyzeResponse, GeminiAnalysisResult
from app.services.fallback_analyzer import analyze_url_with_heuristics, analyze_with_heuristics

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = """You are GhostMode AI, a cybersecurity threat analyst.

Analyze the user-provided message for:
- phishing (credential theft, impersonation, urgent account warnings)
- scams (money requests, prizes, romance/crypto fraud)
- manipulation (pressure, guilt, authority abuse, social engineering)
- toxic behavior (harassment, threats, hate)
- suspicious links (shorteners, lookalike domains, mismatched URLs, malware hosts)

Rules:
- Base conclusions only on evidence in the text; do not invent URLs or facts.
- risk_score: 0-100 (0 = safe, 100 = critical).
- threat_type: primary category - clean, phishing, scam, manipulation, toxic, suspicious_links, mixed (multiple significant threats), or unknown.
- detected_signals: short, concrete bullet phrases (empty list if none).
- explanation: 2-4 clear sentences for a non-expert.
- recommendation: one actionable next step (ignore, verify sender, do not click, report, etc.).
"""

URL_ANALYSIS_INSTRUCTION = """You are GhostMode AI, a URL security analyst.

Analyze the provided URL for phishing, malware, typosquatting, brand impersonation, suspicious redirects, and scam landing pages.

Rules:
- Focus on the URL structure: domain, subdomains, TLD, path, query parameters.
- Flag URL shorteners, lookalike domains (paypa1.com, amaz0n-login.net), non-HTTPS, and login pages on unrelated hosts.
- risk_score: 0-100 (0 = safe, 100 = critical).
- threat_type: primary category - clean, phishing, scam, suspicious_links, mixed, or unknown.
- detected_signals: short concrete phrases (empty if none).
- explanation: 2-4 sentences telling the user what is wrong before they open the link.
- recommendation: block, verify with sender, or safe to proceed.
"""


class AnalysisError(Exception):
    """Raised when Gemini analysis fails."""


class AnalysisConfigurationError(AnalysisError):
    """Raised when API credentials or environment setup is invalid."""


def _gemini_user_message(exc: APIError, model: str) -> str:
    detail = str(exc)
    if exc.code == 429 or "RESOURCE_EXHAUSTED" in detail:
        return (
            "Gemini API quota exceeded. Wait a few minutes, try again later, or enable "
            "billing at https://aistudio.google.com"
        )
    if "not available in your country" in detail.lower() or "free tier is not available" in detail.lower():
        return (
            "Gemini free tier is not available in your region. Enable billing on your "
            "Google AI project at https://aistudio.google.com"
        )
    if exc.code == 400 and "API key" in detail:
        return (
            "GEMINI_API_KEY is invalid. Create a new key at "
            "https://aistudio.google.com/apikey and set it in the project root .env file."
        )
    if exc.code == 404:
        return (
            f"Model '{model}' was not found. Update GEMINI_MODEL in .env "
            "(e.g. gemini-2.5-flash or gemini-2.0-flash)."
        )
    return "Threat analysis service is temporarily unavailable."


class MessageAnalyzer:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client = genai.Client(api_key=settings.gemini_api_key) if settings.gemini_api_key else None

    def analyze(self, text: str) -> AnalyzeResponse:
        if self._client is None:
            return analyze_with_heuristics(text)
        try:
            return self._analyze_with_gemini(text, SYSTEM_INSTRUCTION, "message")
        except AnalysisConfigurationError:
            raise
        except Exception as exc:
            logger.warning(
                "Gemini analysis unavailable, using heuristic fallback: %s", exc
            )
            return analyze_with_heuristics(text)

    def analyze_url(self, url: str) -> AnalyzeResponse:
        if self._client is None:
            return analyze_url_with_heuristics(url)
        try:
            return self._analyze_with_gemini(url, URL_ANALYSIS_INSTRUCTION, "url")
        except AnalysisConfigurationError:
            raise
        except Exception as exc:
            logger.warning(
                "Gemini URL analysis unavailable, using heuristic fallback: %s", exc
            )
            return analyze_url_with_heuristics(url)

    def _analyze_with_gemini(
        self, content: str, system_instruction: str, kind: str
    ) -> AnalyzeResponse:
        label = "URL" if kind == "url" else "message"
        prompt = f"Analyze this {label}:\n\n---\n{content}\n---"

        try:
            response = self._client.models.generate_content(
                model=self._settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.2,
                    response_mime_type="application/json",
                    response_schema=GeminiAnalysisResult,
                ),
            )
        except APIError as exc:
            logger.warning("Gemini API request failed: %s", exc)
            if exc.code == 400 and "API key" in str(exc):
                raise AnalysisConfigurationError(
                    _gemini_user_message(exc, self._settings.gemini_model)
                ) from exc
            raise

        if not response.text:
            if self._settings.analysis_fallback_on_error:
                return analyze_with_heuristics(content)
            raise AnalysisError("Empty response from threat analysis service.")

        try:
            result = GeminiAnalysisResult.model_validate_json(response.text)
        except Exception as exc:
            logger.exception("Failed to parse Gemini response: %s", response.text)
            if self._settings.analysis_fallback_on_error:
                return analyze_with_heuristics(content)
            raise AnalysisError("Invalid response from threat analysis service.") from exc

        return AnalyzeResponse.model_validate(result.model_dump())
