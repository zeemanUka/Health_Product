# Frontend

This folder contains the Next.js Pages Router frontend for the clinician-facing product.

## What It Includes

- marketing landing page
- Clerk-authenticated app shell
- protected overview page
- patient management UI with filters and inline editing
- consultation workflow with raw notes, browser dictation, transform, preview, and send actions
- editable clinician profile page
- settings page for placeholder access, sender defaults, and operational toggles

## Environment Variables

Copy `.env.local.example` to `.env.local`.

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`
- `CLERK_SECRET_KEY`

Notes:

- `NEXT_PUBLIC_API_URL` should point to the FastAPI backend origin
- `CLERK_SECRET_KEY` is required for Clerk SSR helpers in protected pages
- a real Clerk configuration is required for normal local development
- `npm run build` requires Clerk env vars to be present

## Local Development

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Default local URL:

- `http://localhost:3000`

## Scripts

- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run typecheck`

## Auth Flow

- public routes stay available without authentication
- protected routes use Clerk middleware and server-side checks
- the frontend sends the Clerk session token to the backend as `Authorization: Bearer <token>`
- the backend then scopes data access to the authenticated clinician

## Frontend to Backend Contract

- API requests are centralized in `lib/api.ts`
- backend contract types are handwritten in the frontend and follow the FastAPI response models
- the backend OpenAPI schema is available at `/openapi.json`

## Consultation Workflow Notes

- dictation uses the browser Web Speech API only
- raw notes are the only dictation target
- transform actions depend on backend subscription state and operational toggles
- patient email sending depends on subscription state, sender defaults, patient email, and delivery toggle state

## Placeholder Billing Note

The settings page includes a placeholder access flow only.

- card-shaped inputs are validated in the UI and backend
- raw card details are not stored
- no real payment processing is happening
- this must be replaced before any production billing launch

## Deploying to Vercel

Deploy `frontend/` as the project root or monorepo subdirectory in Vercel.

Set these environment variables in Vercel:

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`
- `CLERK_SECRET_KEY`

Deployment notes:

- Clerk must be configured to trust the deployed Vercel domain
- `NEXT_PUBLIC_API_URL` must point to the deployed backend origin
- the backend `FRONTEND_ORIGINS` setting must include the deployed Vercel frontend origin
- if the backend origin changes, update `NEXT_PUBLIC_API_URL` and redeploy

## Production Readiness Notes

- keep provider secrets out of the browser
- use the backend for all OpenRouter and Resend interactions
- ensure the backend is migrated before pointing the frontend at a new deployment
- replace placeholder billing before launch if paid access is intended to collect real money
