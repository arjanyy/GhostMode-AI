# GhostMode AI

**Prototip demonstrues i përfunduar nga [Arjanit Gojani](https://github.com/arjanyy).**

A FastAPI service and Next.js dashboard for reviewing suspicious messages and URLs. The default demo uses local rules. Scores are illustrative and can be wrong. Use fictional examples and avoid sharing private messages or links containing tokens.

## Run the API locally

Use Python 3.12+ in a virtual environment. From the project root on Linux or macOS run

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open [the API documentation](http://127.0.0.1:8000/docs) and try `GET /health`, `POST /analyze` with `{"text":"Hello world"}` and `POST /analyze/url` with `{"url":"https://example.org"}`.

## Run the dashboard

In another terminal with Node.js 22 run

```bash
cd frontend/ghost-mode-ai-dashboard
npm ci
npm run dev -- --webpack --hostname 127.0.0.1
```

Open [the dashboard](http://127.0.0.1:3000). To check the build, run `npm run build -- --webpack`.

## Optional features

Setting `GEMINI_API_KEY` in a private backend environment enables external analysis and sends submitted text or URLs to Gemini. Keep this variable unset for local operation. The optional browser extension in the dashboard's `extension` directory inspects clicked links and can send URLs to the configured API. Use an isolated test browser profile for experiments. The extension and live Gemini integration are outside the verified demo.
