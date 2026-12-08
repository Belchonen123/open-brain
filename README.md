# Open Brain

**A retrieval chatbot that shows its work.** Ask a question and watch the search run: which passages were found, how they were ranked, and which ones the answer cites. When a visitor mentions who they are and what they need, the same conversation becomes a lead in a small CRM.

Live: **https://open-brain-five.vercel.app** (no account needed to chat)

Built by Ben Tzion Elchonen. Contact: belchonen18@gmail.com

## The problem

Most "chat with your documents" demos are a text box and an answer. You cannot tell whether the answer came from the documents or from the model's imagination, and nothing happens with the conversation afterwards. For a team deciding whether to trust an assistant, both gaps matter.

Open Brain makes the retrieval layer visible and gives the conversation somewhere to go.

## What it does

- **Cited answers.** Every reply streams with numbered citations. Click one to see the exact passage.
- **Live retrieval panel.** Beside the chat, the ranked passages appear with their vector score, keyword score and fused score.
- **AI news feed.** Scheduled jobs pull release notes, lab blogs and papers from tiered sources, de-duplicate the same story across sources, and index them so the chat can answer "what shipped this week?" with links.
- **Bring your own document.** Upload a PDF, Word file or text file and ask about it.
- **Lead capture.** When a visitor shares a name, organization or budget, the model calls a tool that fills a lead record. Leads are scored and hot ones alert the operator.
- **Operator mode.** Signed in, the same chat can search the CRM. Any change it wants to make is *proposed*, shown as a card, and applied only after a person confirms. Every change is written to an audit log.
- **Voice input** in browsers that support speech recognition.
- **A voice that comes from a record, not a prompt file.** The assistant's way of thinking and talking is read from Ben's "digital twin" record in Airtable. One field of that record is written to be public and is the only part visitors' chats use; the rest of the record is loaded only for the signed-in operator. No twin text is stored in this repository.

## How it works

```mermaid
flowchart LR
  V[Visitor] -->|question| API["/api/chat (Next.js)"]
  API -->|1. hybrid search| CX[(Convex)]
  CX -->|vector search| E[OpenAI embeddings<br/>text-embedding-3-large, 1024 dims]
  CX -->|keyword search| S[Convex search index]
  CX -->|top 6, fused by RRF| API
  API -->|2. context + tools| C[Claude]
  C -->|streamed answer with citations| V
  C -. capture_lead .-> CX
  C -. search_news .-> CX
  C -. proposed CRM write .-> P[Pending write<br/>needs human confirm]
  P --> CX
  CR[Cron jobs] -->|fetch tiered feeds| CX
```

1. The question is embedded and searched two ways at once: by meaning (vector search) and by exact words (keyword search). Long questions also search their last clause on its own.
2. The two result lists are merged with Reciprocal Rank Fusion, so a passage that ranks well in either list surfaces. The top six go to the model as numbered context.
3. Claude streams the answer over server-sent events. Citations like `[2]` are mapped back to passage ids and stored with the message.
4. Tool calls run between model turns. Visitor tools can only capture the visitor's own lead and search news. Operator tools can read the CRM and *propose* writes.

## What was hard

- **Making retrieval honest.** Vector search alone misses names and acronyms; keyword search alone misses paraphrases. Fusing ranks instead of raw scores avoids tuning weights between two incomparable numbers.
- **Letting a model touch a CRM safely.** The model never writes directly. It stages a pending write with a plain-language summary; a person confirms or rejects; unconfirmed writes expire after a few minutes.
- **One story, many feeds.** The same announcement arrives from a vendor blog, an aggregator and a newsletter. Links are normalised (tracking parameters stripped) and a per-story key keeps the highest-authority source.
- **A public endpoint that spends money.** The chat route validates input, caps message length, and rate-limits each address so one visitor cannot run up the bill.

## Stack

Next.js 15 (App Router) and React 19 · Convex (database, vector and keyword search, scheduled jobs, file storage) · Clerk (sign-in) · Anthropic Claude for chat (`claude-sonnet-5-5`, set in `lib/chat/model-config.ts`) · OpenAI embeddings · Tailwind and shadcn/ui · Vitest

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # starts Next.js and Convex together
```

`.env.example` lists every variable and where it belongs (the web host or the Convex deployment). Embeddings run inside Convex, so `OPENAI_API_KEY` belongs there, not on the web host.

Checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The tests cover the pieces that are pure logic: tool-input sanitising, citation mapping, the rate limiter, lead scoring, query expansion, and the feed parser.

## Deploying

`bash ./deploy.sh` runs the checks, pushes the Convex functions, and deploys to Vercel. The Vercel project is not connected to GitHub, so a merge does not deploy by itself.

After a deploy, check:

1. The home page loads and a visitor question streams an answer with citations.
2. The retrieval panel fills with ranked passages for that question.
3. `/robots.txt`, `/sitemap.xml` and `/opengraph-image` respond.
4. A made-up address shows the 404 page.

## Honest status

- **The operator area is limited to named emails.** `ADMIN_EMAILS` (comma-separated) must be set on both the web host and the Convex deployment; when it is missing, only the site owner's address is an operator.
- **Uploads are open.** Anyone can upload a document without signing in; each upload costs a small amount of embedding spend.
- **The rate limit is per server instance.** It slows one abusive client; it is not a global cap.
- **No measured quality benchmark.** The site shows the pipeline settings, not accuracy numbers, because no evaluation set exists yet.
- **The contact form component exists but is not on the page.** Contact is by email and phone links.
