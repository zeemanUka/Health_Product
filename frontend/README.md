# Frontend

This folder contains the Next.js Pages Router frontend for the clinician-facing product.

## Current Scope

The current frontend includes:

- a TypeScript Next.js app shell
- a branded landing page
- an application overview route
- a settings route with placeholder billing form validation
- active and inactive subscription status cards
- shared styling foundations
- environment variable templates

## Environment Variables

Copy `.env.local.example` to `.env.local`.

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`

## Run Locally

```bash
npm install
npm run dev
```

## Scripts

- `npm run dev`
- `npm run build`
- `npm run start`
- `npm run typecheck`

## Billing Note

The settings page currently presents a client-side placeholder billing experience that mirrors the backend subscription contract. Clerk-authenticated API wiring is still pending, so the frontend does not yet submit this form to the FastAPI subscription endpoints.
