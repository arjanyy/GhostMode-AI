import asyncio
import logging
import re
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, status

from app.config import Settings, get_settings
from app.schemas import AnalyzeRequest, AnalyzeResponse, AnalyzeUrlRequest
from app.services.analyzer import AnalysisConfigurationError, MessageAnalyzer

_URL_PATTERN = re.compile(r"^https?://", re.I)
_BLOCKED_SCHEMES = frozenset({"javascript", "data", "file", "vbscript"})


def normalize_url(raw: str) -> str:
    value = raw.strip()
    if not value:
        raise ValueError("URL must not be empty")
    if not _URL_PATTERN.match(value):
        value = f"https://{value}"
    parsed = urlparse(value)
    if parsed.scheme.lower() in _BLOCKED_SCHEMES:
        raise ValueError(f"Unsupported URL scheme: {parsed.scheme}")
    if not parsed.netloc:
        raise ValueError("URL must include a valid hostname")
    return value

logger = logging.getLogger(__name__)

router = APIRouter(tags=["analysis"])


def get_analyzer(settings: Settings = Depends(get_settings)) -> MessageAnalyzer:
    return MessageAnalyzer(settings)


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    status_code=status.HTTP_200_OK,
    summary="Analyze a message for security threats",
)
async def analyze_message(
    body: AnalyzeRequest,
    settings: Settings = Depends(get_settings),
    analyzer: MessageAnalyzer = Depends(get_analyzer),
) -> AnalyzeResponse:
    text = body.text.strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="text must not be empty or whitespace only",
        )
    if len(text) > settings.max_text_length:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"text exceeds maximum length of {settings.max_text_length} characters",
        )

    try:
        return await asyncio.to_thread(analyzer.analyze, text)
    except AnalysisConfigurationError as exc:
        logger.warning("Analysis configuration error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@router.post(
    "/analyze/url",
    response_model=AnalyzeResponse,
    status_code=status.HTTP_200_OK,
    summary="Analyze a URL before the user opens it",
)
async def analyze_url(
    body: AnalyzeUrlRequest,
    settings: Settings = Depends(get_settings),
    analyzer: MessageAnalyzer = Depends(get_analyzer),
) -> AnalyzeResponse:
    try:
        url = normalize_url(body.url)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    if len(url) > settings.max_text_length:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"url exceeds maximum length of {settings.max_text_length} characters",
        )

    try:
        return await asyncio.to_thread(analyzer.analyze_url, url)
    except AnalysisConfigurationError as exc:
        logger.warning("Analysis configuration error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc
