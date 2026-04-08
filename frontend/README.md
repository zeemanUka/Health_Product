# Frontend

This folder contains the Next.js Pages Router frontend for the clinician-facing product.

## Current Scope

The current frontend includes:

- a TypeScript Next.js Pages Router app
- a branded landing page
- Clerk integration with middleware-based protected routes
- a custom sign-in page
- a protected application overview route
- a protected patient directory scaffold
- a protected consultation workflow with visit creation, editing, dictation, transform, email preview, and send actions
- a protected profile page
- a settings route wired to backend placeholder billing and sender defaults endpoints
- shared styling foundations
- environment variable templates

## Environment Variables

Copy `.env.local.example` to `.env.local`.

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`
- `CLERK_SECRET_KEY`

A real `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is required for `npm run build`.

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

The settings page now submits the placeholder billing form to the FastAPI subscription endpoints.

- raw card details are validated and then cleared from the UI state
- the backend still stores only the placeholder subscription state
- this is still not real payment processing
