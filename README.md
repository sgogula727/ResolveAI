# ResolveAI

[Open ResolveAI](https://resolveai-727.sgogula727.workers.dev)

## Cloudflare deployment

[Try the public demo](https://resolveai-727.sgogula727.workers.dev/demo) without an account. Ask a question, switch to Agent dashboard, send a reply and return to Customer chat. Demo tickets live in the current browser. Use fictional data only.

[Create a workspace](https://resolveai-727.sgogula727.workers.dev/signup) with a company name and a passkey. Keep the passkey backed up. Each registration creates one isolated D1 workspace with one owner. There are no team invitations or recovery flow. Names are display labels and do not verify company identity.

Use **Copy customer link** in the dashboard. Anyone with the link can submit a ticket. A browser cookie identifies returning customers for 30 days. Select a previous question from chat history to see replies. Agents can refresh the queue, reply, leave private notes and reopen issues. The dashboard shows the latest 500 tickets and customer history shows up to 50. The same 510 synthetic articles and deterministic matching rules apply across workspaces. No email is sent.

From `demo/` with Node 22.14+ run the following to test and deploy to the configured account.

```sh
npm ci
node build.cjs && node test.mjs
npx wrangler login
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
```

The original queue remains available at `/admin` with its existing password. The password is stored as the Wrangler secret `DESK_PASSWORD`. To rotate it, use `npx wrangler secret put DESK_PASSWORD` and update your private password record. The initial deployment used a local ignored `.dev.vars.json` file. Never commit credentials.

To run the Chrome integration test, apply migrations with `npx wrangler d1 migrations apply DB --local`, start `npx wrangler dev --local --port 8792` and run `node browser-test.mjs` in another terminal from demo/. The FastAPI and Next.js app below runs separately.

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
