from enum import Enum

from pydantic import BaseModel, Field


class ThreatType(str, Enum):
    CLEAN = "clean"
    PHISHING = "phishing"
    SCAM = "scam"
    MANIPULATION = "manipulation"
    TOXIC = "toxic"
    SUSPICIOUS_LINKS = "suspicious_links"
    MIXED = "mixed"
    UNKNOWN = "unknown"


class AnalyzeRequest(BaseModel):
    text: str = Field(
        ...,
        min_length=1,
        description="Message or content to analyze for security threats.",
    )


class AnalyzeUrlRequest(BaseModel):
    url: str = Field(
        ...,
        min_length=4,
        description="HTTP(S) URL to analyze before the user opens it.",
    )


class AnalyzeResponse(BaseModel):
    risk_score: float = Field(
        ...,
        ge=0,
        le=100,
        description="Overall risk from 0 (safe) to 100 (critical).",
    )
    threat_type: ThreatType
    detected_signals: list[str] = Field(
        default_factory=list,
        description="Specific indicators found in the message.",
    )
    explanation: str
    recommendation: str


class GeminiAnalysisResult(BaseModel):
    """Schema enforced on Gemini structured output."""

    risk_score: float = Field(ge=0, le=100)
    threat_type: ThreatType
    detected_signals: list[str] = Field(default_factory=list)
    explanation: str
    recommendation: str
