#!/usr/bin/env bash
set -euo pipefail

echo "Running local verification..."
npm run lint
npx tsc --noEmit
npm test
npm run build

echo "Deploying Convex functions/schema..."
npx convex deploy

echo "Deploying Vercel production..."
npx vercel deploy --prod --yes
