# HealthTech Product

This repository is organized as a monorepo with two application surfaces:

- `frontend/` for the clinician-facing Next.js app
- `backend/` for the FastAPI API and service layer

## Phase 1 Status

Phase 1 establishes the monorepo structure, baseline manifests, environment templates, and minimal runnable app entrypoints. The backend currently exposes a health endpoint. The frontend currently includes a branded landing page and an app placeholder route that later phases will wire to authentication and live data.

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

Phase 2 should implement the backend application architecture in detail:

- configuration loading
- database session setup
- SQLAlchemy models
- Alembic migration wiring
- Clerk JWT verification
- protected API routing

