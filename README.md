# ResolveAI

[Private support desk](https://resolveai-support-727.inquisitivehummingbird16.chatgpt.site)

The hosted Cloudflare Worker uses D1 for tickets and internal notes. Search by question, queue or ID, filter by priority or status, review escalations and browse 510 synthetic articles. The server runs the same deterministic engine as the local fallback. No email is sent. Use fictional data. Previous browser-local history is separate.

Run `cd demo && node build.cjs && node test.mjs` with Node 22.14+ to exercise the Worker against SQLite. The hosted entry point is built from desk.html, dist/engine.js and worker.mjs. The FastAPI/Next.js app below is separate.

## Local app

Use Python 3.11+ and Node 22. From the repository root run these commands.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python -m uvicorn backend.main:app
```

In another terminal run these commands and open http://localhost:3000/tickets.

```sh
cd frontend
npm ci
npm run build
npm start
```

The FastAPI server uses SQLite by default. Without a key it runs the demo engine through Node. The engine searches 510 synthetic instructions via cosine similarity on binary word vectors and applies routing rules. It does not search uploaded articles.

For model-backed processing set MISTRAL_API_KEY in a root .env and ingest approved articles via POST /documents at http://localhost:8000/docs. This sends text to Mistral. The model selects an allowlisted action in JSON after vector retrieval. GET /tickets/{id}/actions and /metrics expose decisions and measurements. Keep the API local until authentication, access controls and data handling are configured.

## Checks

- Run `.venv/bin/python -m pytest -q` for backend and offline integration tests.
- Run `node demo/evaluate.js` for the synthetic smoke test. On 20 hand-written in-scope prompts, 17 expected titles ranked first and those 17 were marked resolved. The misses involved two-factor authentication, board history and calendar ownership. This small developer-written sample cannot establish production retrieval accuracy, customer resolution rate or latency. Validate those with representative held-out tickets, human-reviewed outcomes and end-to-end timing under load.
