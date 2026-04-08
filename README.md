# HealthTech Product

This repository contains a production-structured monorepo with two application surfaces:

- `frontend/` for the clinician-facing Next.js Pages Router app
- `backend/` for the FastAPI API, SQLite data layer, LLM integration, and email delivery

The product supports authenticated clinicians, patient and consultation management, OpenRouter-powered consultation transforms, optional SMTP-based patient email delivery, and placeholder subscription gating.

## Architecture

```text
Clerk auth in Next.js
  -> frontend sends Clerk bearer token to FastAPI
  -> backend verifies Clerk JWT through JWKS
  -> backend scopes all patient, tag, visit, and settings data by clerk_user_id

Consultation workflow
  -> clinician writes or dictates raw notes in frontend
  -> backend stores visit in SQLite
  -> backend calls OpenRouter with tool-calling flow
  -> backend persists structured output and patient email draft
  -> backend sends patient email through SMTP when enabled
```

## Repository Layout

```text
backend/
  app/
  alembic/
  Dockerfile
  pyproject.toml
  .env.example
  README.md
frontend/
  pages/
  components/
  lib/
  package.json
  .env.local.example
  README.md
implementation.md
task.md
```

## Tech Decisions

- Frontend: Next.js Pages Router with TypeScript
- Backend: FastAPI on Python 3.11+
- Database: SQLite only
- ORM and migrations: SQLAlchemy 2.x and Alembic
- Auth: Clerk
- LLM provider: OpenRouter
- Email provider: SMTP
- Tag model: normalized tag tables instead of JSON text
- API contract source: FastAPI OpenAPI

## Billing Decision

Billing is currently a placeholder flow.

- the app validates card-shaped input only
- raw card details are not stored
- no payment processor is connected
- only access state needed for gating is persisted

This must be replaced before any real production payment collection. The current implementation is suitable only for placeholder access control, not live billing.

## Local Setup

### 1. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

The backend runs on `http://localhost:8000` by default.

Useful backend URLs:

- health check: `http://localhost:8000/api/health`
- OpenAPI schema: `http://localhost:8000/openapi.json`
- Swagger UI: `http://localhost:8000/docs`

### 2. Frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local
npm run dev
```

The frontend runs on `http://localhost:3000` by default and expects the backend at `NEXT_PUBLIC_API_URL`.

## Running the Full App Locally

Start the backend first, then the frontend:

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload
```

```bash
cd frontend
npm run dev
```

To use the authenticated app locally you will need:

- a Clerk application with working frontend and backend keys
- backend Clerk JWKS and issuer values
- frontend Clerk publishable key and secret key
- an OpenRouter API key for transforms
- SMTP server credentials plus a sender email for delivery

## Migration Workflow

From `backend/`:

Apply all migrations:

```bash
alembic upgrade head
```

Create a new migration after model changes:

```bash
alembic revision --autogenerate -m "describe change"
```

Rollback one migration:

```bash
alembic downgrade -1
```

SQLite schema changes should be applied before starting the frontend against a changed backend contract.

## Required Environment Variables

### Backend

Core runtime:

- `APP_NAME`
- `APP_ENV`
- `API_PREFIX`
- `FRONTEND_ORIGINS`
- `SQLITE_PATH`

Clerk auth:

- `CLERK_JWKS_URL`
- `CLERK_ISSUER`
- `CLERK_AUDIENCE`

OpenRouter:

- `OPENROUTER_API_KEY`
- `OPENROUTER_MODEL`
- `OPENROUTER_API_URL`
- `OPENROUTER_TIMEOUT_SECONDS`
- `OPENROUTER_SITE_URL`
- `OPENROUTER_APP_NAME`

SMTP:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USERNAME`
- `SMTP_PASSWORD`
- `SMTP_USE_TLS`
- `SMTP_USE_STARTTLS`
- `SMTP_TIMEOUT_SECONDS`
- `SMTP_FROM_EMAIL`
- `SMTP_FROM_NAME`

### Frontend

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`
- `CLERK_SECRET_KEY`

## Deployment

### Frontend on Vercel

Deploy `frontend/` as a Next.js project.

Production environment variables required in Vercel:

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`
- `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`
- `CLERK_SECRET_KEY`

Operational notes:

- the Clerk production instance must allow the deployed frontend domain
- `NEXT_PUBLIC_API_URL` must point to the deployed backend origin
- the backend CORS config must include the Vercel frontend origin in `FRONTEND_ORIGINS`

### Backend on a Container Host

Deploy `backend/` as a single FastAPI service on a host such as Render, Railway, Fly, or another container platform.

Build target:

```bash
docker build -t healthtech-backend backend
```

Container runtime requirements:

- mount a persistent disk or volume for the SQLite database file
- set `SQLITE_PATH` to a path on that mounted volume
- run Alembic migrations before or during deploy
- expose the FastAPI app on the platform port

Example volume-minded run command:

```bash
docker run \
  --rm \
  -p 8000:8000 \
  -e SQLITE_PATH=/data/app.db \
  -v "$(pwd)/backend/data:/data" \
  healthtech-backend
```

### SQLite Deployment Constraints

SQLite is intentionally the only database in this project, which means deployment has two hard requirements:

- the SQLite file must live on a persistent mounted volume or disk
- the backend should run as a single instance for write safety

If the backend container restarts without a persistent volume, the database file is lost. If multiple backend instances write to the same SQLite database in an uncontrolled way, write contention and operational issues become much more likely. Treat the backend as a single-instance service unless the database layer is replaced.

## Production Checklist

- configure Clerk production keys and issuer settings
- configure OpenRouter API key and model
- configure SMTP server credentials and sender email
- set `FRONTEND_ORIGINS` to the deployed frontend origin
- mount persistent storage for SQLite
- run `alembic upgrade head`
- keep backend to a single instance
- replace placeholder billing before any live payment collection

## Project Docs

- backend setup and API notes: [backend/README.md](/Users/apple/Documents/HealthTech%20Product/backend/README.md)
- frontend setup and deployment notes: [frontend/README.md](/Users/apple/Documents/HealthTech%20Product/frontend/README.md)
