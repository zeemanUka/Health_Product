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
- patient CRUD endpoints
- visit CRUD endpoints
- filtered patient listing with search, date range, tags, sort, and pagination
- distinct tag listing for the current user
- ownership-scoped query behavior across patient and visit routes
- backend tests for scoping and patient filtering behavior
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
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`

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
