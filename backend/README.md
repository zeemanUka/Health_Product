# Backend

This folder contains the FastAPI backend for the clinician-facing consultation product.

## What It Handles

- Clerk bearer-token verification through JWKS
- `clerk_user_id`-scoped user, patient, tag, visit, and settings data
- placeholder subscription gating
- OpenRouter-backed consultation transforms
- SMTP-backed patient email delivery
- SQLite persistence with SQLAlchemy and Alembic

## Current API Surface

- `GET /api/health`
- `GET /api/auth/me`
- `GET /api/subscription`
- `POST /api/subscription/activate`
- `POST /api/subscription/cancel`
- `GET /api/settings/profile`
- `PATCH /api/settings/profile`
- `GET /api/settings/email`
- `PATCH /api/settings/email`
- `GET /api/settings/operations`
- `PATCH /api/settings/operations`
- patient CRUD and filtered patient listing
- patient visit CRUD
- `GET /api/tags`
- `POST /api/transforms/preview`
- `POST /api/visits/{visit_id}/transform`
- `POST /api/visits/{visit_id}/send-email`

## Environment Variables

Copy `.env.example` to `.env`.

### App and database

- `APP_NAME`
- `APP_ENV`
- `API_PREFIX`
- `FRONTEND_ORIGINS`
- `SQLITE_PATH`

### Clerk

- `CLERK_JWKS_URL`
- `CLERK_ISSUER`
- `CLERK_AUDIENCE`

`CLERK_AUDIENCE` can be left empty if your Clerk token setup does not require an audience check.

### OpenRouter

- `OPENROUTER_API_KEY`
- `OPENROUTER_MODEL`
- `OPENROUTER_API_URL`
- `OPENROUTER_TIMEOUT_SECONDS`
- `OPENROUTER_SITE_URL`
- `OPENROUTER_APP_NAME`

### SMTP

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USERNAME`
- `SMTP_PASSWORD`
- `SMTP_USE_TLS`
- `SMTP_USE_STARTTLS`
- `SMTP_TIMEOUT_SECONDS`
- `SMTP_FROM_EMAIL`
- `SMTP_FROM_NAME`

## Local Development

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

Default local URL:

- `http://localhost:8000`

Useful endpoints:

- health: `http://localhost:8000/api/health`
- OpenAPI: `http://localhost:8000/openapi.json`
- Swagger UI: `http://localhost:8000/docs`

## Tests

Run the backend test suite from `backend/`:

```bash
pytest -q
```

## Migration Workflow

Apply all migrations:

```bash
alembic upgrade head
```

Create a new migration:

```bash
alembic revision --autogenerate -m "describe change"
```

Rollback one migration:

```bash
alembic downgrade -1
```

If a model change affects API behavior, apply the migration before testing the frontend against the changed backend.

## Auth and Data Scoping

- every protected route requires a Clerk bearer token
- backend verification uses Clerk JWKS and issuer values from env
- the local user record is keyed by `clerk_user_id`
- all patient, tag, visit, and settings queries are scoped to the authenticated clinician

## Placeholder Billing

The subscription flow is intentionally not connected to Stripe, Clerk Billing, or any live payment processor.

- card-shaped input is validated
- raw card details are not stored
- only subscription state needed for access gating is persisted
- this implementation must be replaced before production payment collection

## Transform Behavior

The transform layer uses OpenRouter chat completions with a required tool-calling loop.

- `POST /api/transforms/preview` generates structured output without creating a visit
- `POST /api/visits/{visit_id}/transform` persists structured visit output and draft patient email fields
- failed upstream calls mark the visit transform state as `failed`
- transform routes are additionally controlled by the clinician operational toggle stored in settings

Required transform-related env:

- `OPENROUTER_API_KEY`
- `OPENROUTER_MODEL`

## Email Delivery Behavior

The email layer keeps provider credentials on the backend and sends through SMTP.

- sender defaults are stored per clinician through `/api/settings/email`
- the effective sender can fall back to configured backend defaults
- `POST /api/visits/{visit_id}/send-email` sends the saved draft to the patient email on file
- successful sends store provider message ID and sent timestamp
- failed sends mark the visit email state as `failed`
- delivery routes are additionally controlled by the clinician operational toggle stored in settings

Required email-related env:

- `SMTP_HOST`
- `SMTP_FROM_EMAIL`

## Docker

Build:

```bash
docker build -t healthtech-backend .
```

Run locally with a mounted SQLite volume:

```bash
docker run \
  --rm \
  -p 8000:8000 \
  -e SQLITE_PATH=/data/app.db \
  -v "$(pwd)/data:/data" \
  healthtech-backend
```

## Deployment Notes

This backend is intended for a container host with persistent storage.

Production requirements:

- mount a persistent disk or volume for the SQLite file
- set `SQLITE_PATH` to the mounted storage path
- set production Clerk, OpenRouter, and SMTP env vars
- run `alembic upgrade head`
- set `FRONTEND_ORIGINS` to the deployed frontend origin

SQLite-specific operational constraints:

- do not deploy this backend as a horizontally scaled multi-writer service
- prefer a single backend instance
- treat the mounted volume as mandatory, not optional

Without a persistent volume, container restarts lose the database. Without a single-instance deployment model, SQLite write coordination becomes risky.
