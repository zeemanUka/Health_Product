# Implementation Plan

## Confirmed Expectations

- Build a production-structured monorepo with `frontend/` and `backend/`.
- Use Next.js Pages Router for the frontend and FastAPI for the backend.
- Keep source files free of code comments.
- Keep the UI visually strong without gradients, using flat color intentionally by usage.
- Use OpenRouter for the LLM flow.
- Use Resend for email delivery.
- Do not integrate Stripe, Clerk Billing, or webhooks for billing.

## Billing Assumption

The billing requirement from `task.md` conflicts with the newer instruction to avoid Stripe, Clerk Billing, and webhooks. To keep the product flow moving without implementing unsafe card handling, the subscription phase should be treated as a gated placeholder:

- build a subscription screen with card-style inputs and clear validation
- do not store raw card data
- do not charge cards
- persist only subscription state needed for app gating
- document clearly that this is a non-production billing placeholder until a real processor is added

## Phase 1: Monorepo Foundation

Create the required top-level structure and baseline tooling:

- `backend/` FastAPI project scaffold
- `frontend/` Next.js Pages Router scaffold
- root `README.md`
- backend `.env.example`
- frontend `.env.local.example`
- backend `README.md`
- frontend `README.md`

Lock the core technical defaults at this stage:

- REST API
- SQLite only
- SQLAlchemy 2.x with Alembic
- Clerk auth
- OpenAPI as the backend contract source
- normalized patient tags

## Phase 2: Backend Core Architecture

Set up the FastAPI backend foundation:

- app entrypoint and router structure
- settings/config from environment
- database engine and session management
- SQLAlchemy models
- Alembic initial migration
- Clerk JWT verification via JWKS
- auth dependency that scopes every protected request to `clerk_user_id`
- CORS support for local frontend and production origins

Core models for this phase:

- `UserAccount` or equivalent local user mapping keyed by `clerk_user_id`
- `Patient`
- `Tag`
- patient-tag association table
- `Visit`
- optional subscription status model if needed for clean gating

## Phase 3: Backend Domain API

Implement the app-facing API needed for CRUD and filtering:

- patient create, read, update
- visit create, read, update
- `GET /patients` with search, date range, tags, sorting, pagination
- `GET /tags` for distinct tags by current user
- `PATCH /patients/{id}` for patient fields and tag updates
- ownership checks on every query path
- validation and consistent 401, 403, 404, and 422 behavior

Also add:

- `last_visit_at` maintenance on visit create and update
- response schemas for stable frontend contracts
- at least minimal backend tests around auth scoping or ownership

## Phase 4: Subscription Gating Placeholder

Implement a simplified subscription flow without third-party billing:

- backend flag or status for whether a clinician is subscribed
- protected endpoints or feature gates that enforce subscribed vs not subscribed
- frontend settings or billing page with a card-details form experience
- form validation only, without storing raw card details
- transition to active subscription state after the placeholder flow

This phase should be isolated so a real payment processor can replace it later without rewriting the rest of the app.

## Phase 5: LLM Transformation Service

Implement the consultation transformation workflow through OpenRouter:

- backend service wrapper for OpenRouter API calls
- prompt and tool-calling flow to structure raw consultation notes
- second tool or structured output step for patient-friendly email content
- persistence of transformed data on the visit
- failure handling for malformed model output, timeouts, and provider errors

Recommended persisted outputs:

- structured consultation summary
- patient-facing summary
- next steps
- draft email subject
- draft email body
- transformation status
- last transformed timestamp

## Phase 6: Email Delivery

Implement server-side email sending with Resend:

- Resend client integration in backend only
- endpoint to send the composed patient email
- guard against sending when patient email is missing
- record email send status and sent timestamp if included in the data model
- sender defaults configurable from settings

No email provider keys should ever reach the browser.

## Phase 7: Frontend App Foundation

Build the Next.js application shell and shared frontend infrastructure:

- Clerk integration for auth
- protected app routes
- central API client using Clerk session token as bearer token
- reusable layout with navigation
- flat-color design system with strong typography, spacing, and state treatment
- accessible form controls, buttons, and feedback states

Pages to scaffold in this phase:

- landing page
- app shell
- patient list
- consultation editor
- profile
- settings

## Phase 8: Consultation Workflow UI

Implement the main clinician workflow first:

- create and edit consultation
- raw notes textarea
- voice dictation using the browser Web Speech API
- mic states, error states, and append-to-notes behavior
- transform action wired to backend
- structured result display
- patient email preview
- send email action

This phase should prioritize a complete happy path over edge-case polish.

## Phase 9: Patient Management UI

Implement patient search and organization flows:

- patient list with debounced search
- date range filters
- tag filter
- default sort by last visit descending
- URL query synchronization
- patient detail or inline editing flows as needed
- tag editing on patients
- clear empty, loading, and error states

## Phase 10: Profile, Settings, and Operational UX

Complete the remaining app surfaces:

- profile page with Clerk user info and optional clinician display fields
- settings page for sender defaults, API-related toggles, and subscription status
- guardrails around unsubscribed access
- better state messaging throughout the app
- responsive layout refinement across desktop and mobile

## Phase 11: Documentation and Deployment

Document local development and deployment clearly:

- root setup and run instructions
- backend migration workflow
- required environment variables
- Vercel deployment notes for frontend
- container deployment notes for backend
- explicit persistent-volume requirement for SQLite
- single-instance backend note for SQLite write safety

Also include the architecture decision that billing is currently a placeholder and must be replaced before production payment collection.

## Suggested Execution Order

1. Phase 1
2. Phase 2
3. Phase 3
4. Phase 7
5. Phase 8
6. Phase 9
7. Phase 4
8. Phase 5
9. Phase 6
10. Phase 10
11. Phase 11

## Why This Order

The backend contract should stabilize before the frontend is deeply wired. The main product value sits in the consultation workflow, so that path should ship before lower-priority pages. Billing is intentionally kept as a replaceable placeholder because the requested constraints remove any real payment processor integration.
