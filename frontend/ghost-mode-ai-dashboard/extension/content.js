const SKIP_SCHEMES = /^(mailto:|tel:|javascript:|#)/i;

function resolveUrl(href, base) {
  try {
    return new URL(href, base).href;
  } catch {
    return null;
  }
}

function isExternalHttp(url) {
  if (!url || SKIP_SCHEMES.test(url)) return false;
  try {
    const parsed = new URL(url);
    if (!/^https?:$/i.test(parsed.protocol)) return false;
    if (parsed.origin === window.location.origin) return false;
    return true;
  } catch {
    return false;
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showOverlay(verdict, targetUrl, onProceed, onCancel) {
  const existing = document.getElementById("ghostmode-shield-overlay");
  if (existing) existing.remove();

  const root = document.createElement("div");
  root.id = "ghostmode-shield-overlay";
  root.className = "gm-shield-overlay";
  root.innerHTML = `
    <div class="gm-shield-panel gm-shield-panel--${verdict.level}" role="dialog">
      <div class="gm-shield-header">
        <span class="gm-shield-logo">🛡</span>
        <div>
          <h2 class="gm-shield-title">${escapeHtml(verdict.title)}</h2>
          <p class="gm-shield-headline">${escapeHtml(verdict.headline)}</p>
        </div>
      </div>
      <p class="gm-shield-url">${escapeHtml(targetUrl)}</p>
      <p class="gm-shield-explanation">${escapeHtml(verdict.explanation)}</p>
      <ul class="gm-shield-flags">${verdict.indicators.slice(0, 5).map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>
      <p class="gm-shield-action"><strong>What to do:</strong> ${escapeHtml(verdict.recommendedAction)}</p>
      <div class="gm-shield-buttons">
        <button type="button" class="gm-shield-btn gm-shield-btn--ghost" data-gm-cancel>Go back</button>
        <button type="button" class="gm-shield-btn gm-shield-btn--${verdict.shouldBlock ? "danger" : "primary"}" data-gm-proceed>
          ${verdict.shouldBlock ? "I understand — open anyway" : "Continue to site"}
        </button>
      </div>
      <p class="gm-shield-brand">GhostMode AI · Link Shield</p>
    </div>
  `;

  document.documentElement.appendChild(root);
  root.querySelector("[data-gm-cancel]")?.addEventListener("click", () => {
    root.remove();
    onCancel?.();
  });
  root.querySelector("[data-gm-proceed]")?.addEventListener("click", () => {
    root.remove();
    onProceed?.();
  });
  root.addEventListener("click", (e) => {
    if (e.target === root) {
      root.remove();
      onCancel?.();
    }
  });
}

function showLoading(targetUrl) {
  showOverlay(
    {
      level: "caution",
      title: "Checking link…",
      headline: "GhostMode is analyzing this URL",
      explanation: "Please wait while we scan for phishing and scam patterns.",
      recommendedAction: "Do not close this window.",
      indicators: ["Scanning…"],
      shouldBlock: false,
    },
    targetUrl,
    null,
    null
  );
}

function navigateTo(url, newTab) {
  if (newTab) {
    window.open(url, "_blank", "noopener,noreferrer");
  } else {
    window.location.assign(url);
  }
}

async function interceptNavigation(url, newTab) {
  showLoading(url);

  let response;
  try {
    response = await chrome.runtime.sendMessage({ type: "ANALYZE_URL", url });
  } catch {
    response = { ok: false, error: "Extension error" };
  }

  const existing = document.getElementById("ghostmode-shield-overlay");
  if (existing) existing.remove();

  if (!response?.ok) {
    showOverlay(
      {
        level: "caution",
        title: "Could not verify link",
        headline: "Analysis unavailable",
        explanation: response?.error || "Check your connection or GhostMode API.",
        recommendedAction: "Proceed only if you trust the sender.",
        indicators: ["Offline / API error"],
        shouldBlock: false,
      },
      url,
      () => navigateTo(url, newTab),
      () => {}
    );
    return;
  }

  const verdict = response.verdict;
  if (verdict.autoOpenSafe) {
    navigateTo(url, newTab);
    return;
  }

  showOverlay(verdict, url, () => navigateTo(url, newTab), () => {});
}

async function isShieldEnabled() {
  const stored = await chrome.storage.sync.get(["shieldEnabled"]);
  return stored.shieldEnabled !== false;
}

document.addEventListener(
  "click",
  (event) => {
    const anchor = event.target?.closest?.("a[href]");
    if (!anchor || anchor.closest?.("#ghostmode-shield-overlay")) return;
    if (anchor.dataset?.gmNoIntercept === "true") return;

    const href = anchor.getAttribute("href");
    if (!href) return;

    const resolved = resolveUrl(href, document.baseURI);
    if (!isExternalHttp(resolved)) return;

    event.preventDefault();
    event.stopPropagation();

    void (async () => {
      const enabled = await isShieldEnabled();
      if (!enabled) {
        navigateTo(resolved, anchor.target === "_blank");
        return;
      }
      await interceptNavigation(resolved, anchor.target === "_blank");
    })();
  },
  true
);
