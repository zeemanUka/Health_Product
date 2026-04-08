You are a senior full-stack engineer. Build a production-structured monorepo with TWO top-level folders: `frontend/` (Next.js, Pages Router) and `backend/` (FastAPI). Implement end-to-end features below. Prefer clear boundaries, typed code, and minimal but real UX (not placeholders).
## Product
A doctor-facing app that transforms consultation notes for patients, with optional email delivery of a patient-friendly summary and next steps.
### Core domain
- Authenticated clinician (Clerk: Sign in with Google + GitHub).
- Subscriptions / paid access (use Clerk Billing if straightforward; otherwise Stripe Customer Portal + webhooks—pick one and implement fully enough for “subscribed vs not” gating).
- Data per consultation: patient name, patient email, date of visit, raw consultation notes, transformed/summary fields as needed.
- “Tool calling” flow: backend uses an LLM with function/tool calling to (a) structure the clinical note and (b) prepare a patient-facing email body (summary + next steps). Actually send email via a provider (e.g. Resend, SendGrid, or SMTP) using server-side API keys only.
- Pages/routes (Next.js Pages Router):
  - Landing (marketing + CTA to sign in)
  - App: create/edit consultation, run transform, preview patient email, send email
  - Patient list & search: filters by patient name search, date range, last visit, tags (e.g. “follow-up needed”); allow editing tags on a patient
  - Profile (user info from Clerk + optional clinician display fields)
  - Settings (API-related toggles, email sender defaults if applicable, subscription status)
- Voice-to-text for RAW notes only: use the browser Web Speech API (SpeechRecognition) with mic button, states, errors, append transcript to the raw notes field. No server-side transcription required for v1.
### Backend (`backend/`)
- FastAPI, Python 3.11+, `uvicorn`.
- **SQLite** as the only database: single file path from env `SQLITE_PATH` (default `data/app.db`). Use SQLAlchemy 2.x (or SQLModel) + **Alembic** migrations.
- Models (adjust names but keep relationships):
  - User mapping: store `clerk_user_id` (string) as stable foreign key from Clerk JWT `sub`.
  - Patient: belongs to user; fields include name, email, tags (choose normalized tag tables OR JSON text—justify in README), optional `last_visit_at` maintained on visit create/update for fast sorting.
  - Visit/Consultation: belongs to patient; date_of_visit; raw_notes; transformed/summary fields; timestamps.
- Auth: verify Clerk JWT on protected routes (JWKS). All queries scoped by `clerk_user_id`.
- REST (or minimal GraphQL—prefer REST) endpoints including:
  - CRUD for patients and visits as needed for the UI
  - `GET /patients` with query params: `q`, `from`, `to`, `tag`/`tags`, sort (default last visit desc), pagination
  - `GET /tags` for distinct tags for the current user (optional but preferred)
  - `PATCH /patients/{id}` including tag updates
  - Consultation transform endpoint(s): accepts visit id or payload; calls LLM with tool calling to produce structured output + patient email content; persists results
  - Email send endpoint: sends the composed email to patient email; record send status/time if reasonable
- CORS configured for local Next dev and for production frontend origin via env `FRONTEND_ORIGINS` (comma-separated).
- Configuration via `.env.example` (no secrets committed).
- Dockerfile for backend; document that SQLite file must be on a **persistent volume** in deployment (container restarts without volume lose data).
- README in `backend/`: run locally, migrations, env vars.
### Frontend (`frontend/`)
- Next.js Pages Router, TypeScript.
- Clerk Next.js SDK for auth; protect app routes.
- Use `NEXT_PUBLIC_API_URL` pointing to FastAPI.
- Central API client (fetch/axios) that attaches Clerk session token as `Authorization: Bearer <token>` to backend.
- Implement the pages listed above with cohesive layout/nav.
- Patient list: debounced search, date range controls, tag filter, URL query sync for filters.
- Consultation UI: raw notes textarea with voice dictation (Web Speech API) + actions for transform + preview email + send.
- Handle loading/error/empty states; basic accessibility for forms and buttons.
- README in `frontend/`: env vars, run dev, build.
### Integration / contracts
- Share a concise API contract (OpenAPI from FastAPI is ideal; frontend can use generated types or hand-written TS types—choose one approach and be consistent).
- Never expose LLM or email provider secrets to the browser.
### Deployment notes (document in root README)
- Frontend: Vercel.
- Backend: container host (Render/Fly/Railway/Cloud Run) with **mounted disk/volume** for SQLite, single instance for SQLite writes.
- List required env vars for prod.
### Repo layout (must match)
/backend app/ alembic/ Dockerfile pyproject.toml or requirements.txt .env.example README.md /frontend pages/ components/ lib/ package.json .env.local.example README.md README.md (root): how to run both, architecture diagram in text optional

### Quality bar
- Implement happy path + basic validation (422s, 401/403).
- Add at least minimal tests: backend tests for auth scoping or a core service function; frontend smoke is optional.
- `docker compose` optional but appreciated for local `frontend + backend` with volume-mounted SQLite.
Start by scaffolding both folders, database models + migrations, then API, then UI wired to API, then LLM+email integration. If something is ambiguous, make a reasonable default and document it in README.
Deliverables: complete code in `frontend/` and `backend/` as specified, with `.env.example` files and root README.
