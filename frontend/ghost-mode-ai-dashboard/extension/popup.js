const DEFAULT_API = "http://127.0.0.1:8000"

document.addEventListener("DOMContentLoaded", async () => {
  const input = document.getElementById("api")
  const enabled = document.getElementById("enabled")
  const status = document.getElementById("status")
  const stored = await chrome.storage.sync.get(["apiBase", "shieldEnabled"])
  input.value = stored.apiBase || DEFAULT_API
  enabled.checked = stored.shieldEnabled !== false

  document.getElementById("save").addEventListener("click", async () => {
    const value = input.value.trim() || DEFAULT_API
    await chrome.storage.sync.set({
      apiBase: value.replace(/\/$/, ""),
      shieldEnabled: enabled.checked,
    })
    status.textContent = enabled.checked
      ? "Saved. Link Shield is ON."
      : "Saved. Link Shield is OFF."
  })
})
