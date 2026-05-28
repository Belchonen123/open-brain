# Open Brain

Live RAG portfolio demo with Convex, Clerk, Claude, OpenAI embeddings, and a lightweight CRM.

## Local development

```bash
npm install
npm run dev
```

`npm run dev` starts Next.js and Convex together. The app expects `.env.local` to contain the public Convex URL and Clerk publishable key at minimum.

## Deployment

Use `deploy.sh` as the repeatable release path:

```bash
bash ./deploy.sh
```

The script runs lint, TypeScript, a production build, `npx convex deploy`, and `npx vercel deploy --prod --yes`.

## Convex dashboard env vars

Set Convex-side server keys in Convex env:

```text
ANTHROPIC_API_KEY
OPENAI_API_KEY
```

This project uses OpenAI embeddings (`text-embedding-3-large` at 1024 dimensions). Older planning notes may mention Voyage; do not configure Voyage unless the embedding implementation changes back.

Note: the current `app/api/chat` route calls Anthropic from Next.js, so Vercel also needs `ANTHROPIC_API_KEY` until that model call is moved into a Convex action.

Also set:

```text
CLERK_JWT_ISSUER_DOMAIN
```

## Clerk JWT template for Convex

In Clerk, create a JWT template for Convex and use the issuer domain in Convex auth config:

```text
CLERK_JWT_ISSUER_DOMAIN=https://<your-clerk-domain>
```

The Convex auth config reads this value from Convex env.

## Vercel env vars

Set these in Vercel for Production, Preview, and Development as appropriate:

```text
NEXT_PUBLIC_CONVEX_URL
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
CLERK_SECRET_KEY
ANTHROPIC_API_KEY
NEXT_PUBLIC_SITE_URL
NEXT_PUBLIC_CONTACT_EMAIL
NEXT_PUBLIC_LINKEDIN_URL
NEXT_PUBLIC_CALENDAR_URL
```

Do not put `OPENAI_API_KEY` in Vercel for this app; embeddings run in Convex.

## Granting admin

Go to Clerk dashboard -> user -> public metadata and set:

```json
{"role": "admin"}
```

Admins can access `/admin`, CRM tools, document inspection, metrics, and seed controls.

## Production smoke checklist

1. Visit the deployed URL in a fresh browser session.
2. Send a visitor chat message and confirm the answer streams.
3. Mention a name/email and confirm a lead appears in production Convex.
4. Sign in as an admin and confirm `/admin` loads.
5. In Chrome desktop, test microphone input from a user click.
6. Confirm `/robots.txt`, `/sitemap.xml`, and `/opengraph-image` return successfully.
