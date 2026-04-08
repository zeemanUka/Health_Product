# Backend

This folder contains the FastAPI backend for the clinician-facing consultation product.

## Current Scope

Phase 1 sets up:

- a production-shaped Python project
- a FastAPI app entrypoint
- a routed health endpoint
- baseline configuration loading
- Docker packaging
- Alembic directory scaffolding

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
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`

## Run Locally

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

## Health Check

```bash
curl http://localhost:8000/api/health
```

## Docker

Build and run:

```bash
docker build -t healthtech-backend .
docker run --rm -p 8000:8000 healthtech-backend
```

The SQLite file will need a persistent mounted volume in deployment. That is intentionally documented early because container restarts without a volume will lose local database state.

