# HealthTech Product

This repository is organized as a monorepo with two application surfaces:

- `frontend/` for the clinician-facing Next.js app
- `backend/` for the FastAPI API and service layer

## Current Status

The repository now includes the monorepo scaffold plus the first usable backend API surface:

- FastAPI app wiring with CORS and environment-based settings
- SQLAlchemy model definitions for users, patients, tags, visits, and subscriptions
- Alembic setup with an initial schema migration
- Clerk JWT verification scaffolding with a protected auth context route
- Ownership-scoped patient, visit, and tag endpoints
- Backend tests covering scoping, filtering, and `last_visit_at` updates
- Next.js Pages Router scaffold with a flat-color marketing shell and app placeholder route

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

## Local Development

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

Backend health check:

```bash
curl http://localhost:8000/api/health
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend expects the backend at `http://localhost:8000` by default.

## Architecture Defaults

- Frontend: Next.js Pages Router with TypeScript
- Backend: FastAPI on Python 3.11+
- Database: SQLite
- ORM and migrations: SQLAlchemy 2.x and Alembic
- Auth: Clerk
- LLM provider: OpenRouter
- Email provider: Resend
- Billing: placeholder subscription gating without a payment processor

## Next Steps

The next phases should add the remaining product layers:

- subscription gating placeholder flows
- OpenRouter transformation endpoints
- Resend delivery endpoints
- frontend auth and workflow wiring
