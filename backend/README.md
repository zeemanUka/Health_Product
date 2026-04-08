# Backend

This folder contains the FastAPI backend for the clinician-facing consultation product.

## Current Scope

The current backend includes:

- a production-shaped Python project
- a FastAPI app entrypoint
- environment-driven configuration loading
- SQLAlchemy models and session wiring
- Alembic configuration and an initial schema migration
- Clerk JWT verification scaffolding
- a routed health endpoint
- a protected auth context endpoint
- placeholder subscription status endpoints
- subscribed-only gating for patient, visit, and tag routes
- patient CRUD endpoints
- visit CRUD endpoints
- OpenRouter transform preview and persisted visit-transform endpoints
- email sender settings endpoints
- Resend-backed visit email delivery with send status tracking
- filtered patient listing with search, date range, tags, sort, and pagination
- distinct tag listing for the current user
- ownership-scoped query behavior across patient and visit routes
- backend tests for placeholder activation, scoping, patient filtering, transform behavior, and email delivery
- Docker packaging

## Environment Variables

Copy `.env.example` to `.env` and set values as needed.

- `APP_NAME`
- `APP_ENV`
- `API_PREFIX`
- `FRONTEND_ORIGINS`
- `SQLITE_PATH`
- `CLERK_JWKS_URL`
- `CLERK_ISSUER`
- `CLERK_AUDIENCE`
- `OPENROUTER_API_KEY`
- `OPENROUTER_MODEL`
- `OPENROUTER_API_URL`
- `OPENROUTER_TIMEOUT_SECONDS`
- `OPENROUTER_SITE_URL`
- `OPENROUTER_APP_NAME`
- `RESEND_API_KEY`
- `RESEND_API_URL`
- `RESEND_TIMEOUT_SECONDS`
- `RESEND_FROM_EMAIL`
- `RESEND_FROM_NAME`

## Run Locally

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload
```

## Health Check

```bash
curl http://localhost:8000/api/health
```

## Test

```bash
pytest -q
```

## Placeholder Billing

The current subscription flow is intentionally not connected to Stripe, Clerk Billing, or any other payment processor.

- card-shaped input is validated server-side
- raw card data is not persisted
- only subscription state needed for access gating is stored
- patient, visit, and tag routes require an active placeholder subscription

## Transform Flow

The current transform layer uses OpenRouter chat completions with a required tool-calling loop.

- `POST /api/transforms/preview` generates structured note output and a patient email draft from raw input
- `POST /api/visits/{visit_id}/transform` runs the same transform flow and persists the result on the visit
- failed upstream calls mark the visit transform state as `failed`

## Email Delivery

The current email layer keeps provider credentials on the backend and sends patient follow-up emails through Resend.

- `GET /api/settings/email` returns the current sender defaults plus the effective sender that will be used
- `PATCH /api/settings/email` stores clinician-level sender overrides without exposing provider keys
- `POST /api/visits/{visit_id}/send-email` sends the current visit draft to the patient email on file
- send attempts require an active placeholder subscription, a patient email, a saved email subject, and a saved email body
- successful sends store the provider email ID and sent timestamp on the visit
- failed sends mark the visit email state as `failed`

## Migrations

Apply the current schema:

```bash
alembic upgrade head
```

Create a new migration after model changes:

```bash
alembic revision --autogenerate -m "describe change"
```

## Docker

Build and run:

```bash
docker build -t healthtech-backend .
docker run --rm -p 8000:8000 healthtech-backend
```

The SQLite file will need a persistent mounted volume in deployment. That is intentionally documented early because container restarts without a volume will lose local database state.
