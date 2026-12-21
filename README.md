# ResolveAI

**[Try the live demo](https://resolveai-727.sgogula727.workers.dev/demo)** · [Visit the website](https://resolveai-727.sgogula727.workers.dev/) · [Create a workspace](https://resolveai-727.sgogula727.workers.dev/signup)

ResolveAI is a customer support app. It answers common questions from a help library and sends requests that need a person to an agent inbox. You can try both roles in the same browser without signing up.

[![ResolveAI demo with a support chat, suggested questions and an agent dashboard tab](docs/live-demo.png)](https://resolveai-727.sgogula727.workers.dev/demo)

## Try a conversation

1. In **Customer chat**, choose **Where’s my invoice?** You’ll get instructions for downloading a PDF.
2. Start a **New chat** and choose **I was charged twice**. The assistant puts the conversation in the billing queue. It can’t inspect a payment or issue a refund.
3. Select **View in agent dashboard**. Read the customer’s message, add a private note if you like, and send a reply.
4. Switch back to **Customer chat**. You’ll see the reply. The note stays in the dashboard.

The demo runs in your browser. You play both roles, so no support team receives your messages. Clearing site data removes your demo conversations. Please use made-up examples and keep personal and payment information out of the chat.

## Private workspaces

[Sign up](https://resolveai-727.sgogula727.workers.dev/signup) with a company name and a passkey, or [log in](https://resolveai-727.sgogula727.workers.dev/login) with a saved passkey. Each signup creates a separate workspace with one owner. Keep a backup of your passkey. There’s no account recovery or team invitation flow yet.

Use **Copy customer link** in the dashboard to share your workspace’s chat. Anyone with the link can submit a question without creating an account. A browser cookie lets customers return to their own conversations for 30 days. The active chat checks for replies every 10 seconds. Customers can see up to 50 recent conversations.

The dashboard shows the latest 500 tickets. Refresh to pick up new conversations, filter by priority or status, reply, leave private notes, and resolve or reopen a ticket. Workspace conversations are stored in Cloudflare D1. There are no email notifications.

## How answers work

The website uses the same 510 example help entries for every workspace. It maps common synonyms, compares word vectors using cosine similarity, and applies routing rules. A straightforward match can produce an automatic answer. Ambiguous questions, refunds and urgent tickets go to review. Follow-up messages go to the agent queue.

The deployed site doesn’t call a language model or connect to a company’s billing system. The dashboard’s **Auto-resolved** percentage counts initial automated decisions. It doesn’t measure whether customers were satisfied or whether a case stayed closed.

Run `node demo/evaluate.js` to check retrieval. On 20 hand-written questions, the expected article ranked first for 17. The three misses involved two-factor authentication, board history and calendar ownership. This is a small development check. Production accuracy, resolution rate and response times haven’t been established.

## Run the website locally

Use Node.js 22.14+ and npm. The Cloudflare Worker serves the HTML, CSS and JavaScript and handles workspace requests.

```sh
cd demo
npm ci
node build.cjs
node test.mjs
npx wrangler d1 migrations apply DB --local
npx wrangler dev --local --port 8792
```

Open [the local demo](http://localhost:8792/demo). With Chrome installed, run these checks from a second terminal in `demo/`.

```sh
node public-test.mjs
node browser-test.mjs
```

The first check runs the signed-out demo at desktop and phone widths. The second uses a virtual passkey to register a local test workspace and check sign-in, replies and customer isolation.

### Deploy to Cloudflare

For your own deployment, create a D1 database and update the Worker name and D1 database name and ID in `demo/wrangler.jsonc`. Keep the binding named `DB`. From `demo/`, confirm the target account and database before applying remote migrations.

```sh
npx wrangler login
npx wrangler d1 migrations apply DB --remote
npx wrangler deploy
```

The original single-owner queue is available at `/admin` when the `DESK_PASSWORD` Worker secret is configured. Normal workspace owners use passkeys. Never commit credentials.

## Separate FastAPI and Next.js app

The repository also includes a local Python API and Next.js dashboard. These run separately from the public Cloudflare site. Use Python 3.11+ and Node.js 22.14+. From the repository root, run the following commands.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
.venv/bin/python -m pytest -q
.venv/bin/python -m uvicorn backend.main:app
```

In another terminal, start the dashboard and open [the tickets page](http://localhost:3000/tickets).

```sh
cd frontend
npm ci
npm run build
npm start
```

The API defaults to SQLite. Without a key it runs the demo engine through Node and doesn’t search uploaded documents. For model-backed retrieval, set `MISTRAL_API_KEY` in a root `.env` file and add approved articles through `POST /documents` in the [local API docs](http://localhost:8000/docs). This mode sends text to Mistral. Keep the API local until authentication and access controls are in place.
