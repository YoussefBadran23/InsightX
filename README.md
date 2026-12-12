# InsightX

[![CI](https://github.com/YoussefBadran23/InsightX/actions/workflows/ci.yml/badge.svg)](https://github.com/YoussefBadran23/InsightX/actions/workflows/ci.yml)

**Self-service e-commerce analytics platform.** Upload your sales CSV — InsightX cleans it, runs 39 analytics modules (revenue, RFM, market basket, cohort retention, churn prediction, forecasting, and more), and serves interactive dashboards with AI-generated insights. Full English/Arabic (RTL) support.

---

## Architecture

```
┌──────────────┐      REST       ┌──────────────┐     Celery      ┌──────────────┐
│   Frontend    │ ──────────────► │   Backend     │ ──────────────► │    Worker     │
│  Next.js 14   │                 │   FastAPI     │     (Redis)     │  Celery + ML  │
│   :3000       │ ◄────────────── │   :8000       │ ◄────────────── │  39 modules   │
└──────────────┘                  └──────┬───────┘                 └──────┬───────┘
                                         │                                │
                                         ▼                                ▼
                                  ┌──────────────┐                ┌──────────────┐
                                  │ PostgreSQL 16 │◄───────────────│   (shared)    │
                                  │    :5432      │                │    Redis 7    │
                                  └──────────────┘                └──────────────┘
```

**Pipeline:** CSV upload → header mapping → preprocessing → upsert (customers/products/orders) → 39 analytics modules fan out on Celery queues (`celery`, `analytics`, `ml`) → results cached → dashboards + Gemini AI insight bullets.

| Layer      | Tech                                                                  |
| ---------- | --------------------------------------------------------------------- |
| Frontend   | Next.js 14 (App Router), TypeScript, Tailwind CSS, Zustand, Recharts  |
| Backend    | FastAPI, SQLAlchemy 2, Alembic, Pydantic v2                           |
| Worker     | Celery 5, pandas, scikit-learn, Prophet, lifetimes                    |
| Data       | PostgreSQL 16, Redis 7 (broker + result backend + cache)              |
| AI         | Google Gemini (insight generation)                                    |

## Repository structure

```
InsightX/
├── backend/          # FastAPI REST API (auth, upload, KPIs, analytics endpoints)
│   ├── app/          #   routers / models / schemas / core
│   ├── alembic/      #   database migrations
│   └── Dockerfile
├── worker/           # Celery worker — CSV pipeline + 39 analytics modules
│   ├── tasks/        #   stage1-6 pipeline + analytics/ modules (a01…a26, c0x, p0x)
│   └── Dockerfile
├── frontend/         # Next.js dashboard (EN/AR, RTL-aware)
│   └── Dockerfile    #   multi-stage: dev / builder / production runner
├── infrastructure/   # redis.conf, ops notes
├── docs/             # specs, audits, implementation plans
├── docker-compose.yml        # local development (hot-reload everywhere)
└── docker-compose.prod.yml   # production (optimized builds, no source mounts)
```

---

## 1. Environment files

Each service reads its own `.env`. Copy the examples once:

```bash
cp backend/.env.example  backend/.env
cp worker/.env.example   worker/.env
cp frontend/.env.example frontend/.env.local
```

Minimum values to fill in:

| File             | Variable                        | Notes                                                  |
| ---------------- | ------------------------------- | ------------------------------------------------------ |
| `backend/.env`   | `SECRET_KEY`                    | `python -c "import secrets; print(secrets.token_hex(32))"` |
| `backend/.env`   | `GOOGLE_API_KEY`                | Free key: https://aistudio.google.com/apikey           |
| `worker/.env`    | `GOOGLE_API_KEY`                | Same key — worker generates the AI insight bullets     |
| `frontend/.env.local` | `NEXT_PUBLIC_API_URL`      | `http://localhost:8000` for local dev                  |

> `DATABASE_URL` / `REDIS_URL` defaults target the Docker service names (`db`, `redis`).
> For local (non-Docker) runs, change the hosts to `localhost` — see below.

---

## 2. Run with Docker (recommended)

**Prerequisites:** Docker Desktop (or Docker Engine + Compose v2).

```bash
docker compose up --build -d        # build & start db, redis, backend, worker, worker_insights, frontend
# Tables are created automatically — the backend runs `alembic upgrade head` on startup, before uvicorn.
```

| Service     | URL                          |
| ----------- | ---------------------------- |
| Frontend    | http://localhost:3000        |
| Backend API | http://localhost:8000        |
| API docs    | http://localhost:8000/docs   |

Source folders are bind-mounted, so backend (uvicorn `--reload`), worker, and frontend (`next dev`) all hot-reload on save. Useful commands:

```bash
docker compose logs -f backend      # tail one service
docker compose restart worker       # worker doesn't hot-reload task code — restart after edits
docker compose down                 # stop (data persists in named volumes)
docker compose down -v              # stop AND wipe database/redis volumes
```

---

## 3. Run locally without Docker

**Prerequisites:** Python 3.11, Node 20, PostgreSQL 16, Redis 7.

> **Windows note:** Redis has no official Windows build — easiest is `docker run -d -p 6379:6379 redis:7-alpine` or Memurai. Everything else runs natively.

### 3.1 Database

```sql
CREATE USER insightx_user WITH PASSWORD 'insightx_pass';
CREATE DATABASE insightx_db OWNER insightx_user;
```

In `backend/.env` and `worker/.env`, point the URLs at localhost:

```
DATABASE_URL=postgresql://insightx_user:insightx_pass@localhost:5432/insightx_db
REDIS_URL=redis://localhost:6379/0
CELERY_BROKER_URL=redis://localhost:6379/0
CELERY_RESULT_BACKEND=redis://localhost:6379/0
```

### 3.2 Backend (terminal 1)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  ·  source .venv/bin/activate on macOS/Linux
pip install -r requirements.txt
alembic upgrade head              # create tables (first run only)
uvicorn app.main:app --reload --port 8000
```

### 3.3 Worker (terminal 2)

```bash
cd worker
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
# Windows needs a thread/solo pool (prefork is Linux-only):
celery -A celery_app worker --loglevel=info --pool=threads --concurrency=2 -Q celery,analytics,ml
# macOS/Linux:
celery -A celery_app worker --loglevel=info --concurrency=2 -Q celery,analytics,ml
```

The worker auto-adds `backend/` to `sys.path` to import the shared SQLAlchemy models — no extra config needed, just keep the sibling folder layout.

### 3.4 Frontend (terminal 3)

```bash
cd frontend
npm install
npm run dev                       # http://localhost:3000
```

---

## 4. Production with Docker

`docker-compose.prod.yml` builds optimized images: backend with 4 uvicorn workers (no reload, CPU-only torch), a Celery worker (concurrency 4) plus a dedicated `worker_insights` worker draining the AI-insight queue, and the frontend as a ~150 MB standalone Next.js image (multi-stage build, non-root user). The backend runs database migrations automatically on startup.

```bash
# BACKEND_URL is baked into the frontend at build time (NEXT_PUBLIC_*)
export BACKEND_URL=http://YOUR_SERVER_IP:8000     # or https://api.yourdomain.com

docker compose -f docker-compose.prod.yml up --build -d   # migrations auto-run on backend startup
```

Differences from dev: no source bind-mounts, no exposed DB/Redis ports, uploads live in a named `uploads_data` volume shared by backend and worker, `restart: always`.

---

## 5. Deploy to a cloud server (DigitalOcean / any Ubuntu VPS)

Works on any Ubuntu 22.04+ box — DigitalOcean Droplet, AWS EC2, Hetzner, etc. **Minimum 2 GB RAM** (4 GB recommended — the ML stack is heavy).

### 5.1 Provision & install Docker

```bash
ssh root@YOUR_SERVER_IP
curl -fsSL https://get.docker.com | sh
```

### 5.2 Clone & configure

```bash
git clone https://github.com/YoussefBadran23/InsightX.git
cd InsightX

cp backend/.env.example backend/.env
cp worker/.env.example  worker/.env
nano backend/.env   # set SECRET_KEY, GOOGLE_API_KEY,
                    # FRONTEND_URL=http://YOUR_SERVER_IP:3000  (CORS)
nano worker/.env    # set GOOGLE_API_KEY
```

Set strong DB credentials and the public backend URL (used at frontend build time):

```bash
export POSTGRES_USER=insightx_user
export POSTGRES_PASSWORD=$(openssl rand -hex 16)   # save this!
export POSTGRES_DB=insightx_db
export BACKEND_URL=http://YOUR_SERVER_IP:8000
```

### 5.3 Launch

```bash
docker compose -f docker-compose.prod.yml up --build -d   # migrations auto-run on backend startup
```

Open firewall ports and visit the app:

```bash
ufw allow OpenSSH && ufw allow 3000 && ufw allow 8000 && ufw enable
```

→ `http://YOUR_SERVER_IP:3000`

### 5.4 Custom domain + HTTPS (optional but recommended)

Point DNS `A` records (`app.yourdomain.com`, `api.yourdomain.com`) at the server, then put nginx in front:

```bash
apt install -y nginx certbot python3-certbot-nginx
```

```nginx
# /etc/nginx/sites-available/insightx
server {
    server_name app.yourdomain.com;
    location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; }
}
server {
    server_name api.yourdomain.com;
    client_max_body_size 100M;          # CSV uploads
    location / { proxy_pass http://127.0.0.1:8000; proxy_set_header Host $host; }
}
```

```bash
ln -s /etc/nginx/sites-available/insightx /etc/nginx/sites-enabled/
certbot --nginx -d app.yourdomain.com -d api.yourdomain.com
```

Then rebuild the frontend against the HTTPS API and lock down the direct ports:

```bash
export BACKEND_URL=https://api.yourdomain.com
# also set FRONTEND_URL=https://app.yourdomain.com in backend/.env (CORS)
docker compose -f docker-compose.prod.yml up --build -d frontend backend
ufw delete allow 3000 && ufw delete allow 8000
```

### 5.5 Scaling up (optional)

- **Managed databases:** swap the `db`/`redis` containers for DigitalOcean Managed PostgreSQL/Redis — remove those services from `docker-compose.prod.yml` and point `DATABASE_URL`/`REDIS_URL`/`CELERY_*` at the managed connection strings.
- **Updates:** `git pull && docker compose -f docker-compose.prod.yml up --build -d` (then `alembic upgrade head` if migrations changed).
- **Backups:** `docker compose -f docker-compose.prod.yml exec db pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup.sql`

---

## Continuous integration

Every push and every pull request runs the GitHub Actions workflow in `.github/workflows/ci.yml`. It has three jobs that run side by side:

| Job        | What it runs |
| ---------- | ------------ |
| `backend`  | Starts PostgreSQL 16 and Redis 7 (with `infrastructure/redis.conf`), runs `alembic upgrade head`, then `tests/test_db.py` and `tests/test_redis.py` |
| `worker`   | `pytest tests` in `worker/` (module registry, shared coercers and edge cases) |
| `frontend` | `npm ci` and `npm run build`. Lint and type check are reported only. `npm test` runs once a test script exists |

Not run in CI yet: `backend/tests/test_api.py` (needs the full Docker stack and the demo data), the Redis to Celery round-trip test (needs a running worker) and the worker tests that read processed demo parquet files (they skip themselves when the files are missing). `pytest` is not listed in the requirements files, so the workflow installs it on its own.

A failing run blocks a merge only after branch protection for `main` requires the `backend`, `worker` and `frontend` checks (GitHub: Settings > Branches).

## Environment variables reference

| Variable                          | Service          | Purpose                                      |
| --------------------------------- | ---------------- | -------------------------------------------- |
| `DATABASE_URL`                    | backend, worker  | PostgreSQL connection string                 |
| `REDIS_URL` / `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND` | backend, worker | Redis broker / results / cache |
| `SECRET_KEY`                      | backend          | JWT signing — generate 32+ hex chars         |
| `ACCESS_TOKEN_EXPIRE_MINUTES`     | backend          | JWT lifetime (default 60)                    |
| `GOOGLE_API_KEY`, `GEMINI_MODEL`  | backend, worker  | Gemini AI insights (default `gemini-2.5-flash`) |
| `GEMINI_BATCH_SIZE`               | worker           | Modules per Gemini call (default 13 → ~3 calls/upload) |
| `RUN_ANALYTICS_MODULES`           | worker           | Must be `1` (set in compose) — else all 39 modules run in placeholder mode |
| `FRONTEND_URL`                    | backend          | Allowed CORS origin                          |
| `MAX_UPLOAD_SIZE_MB`              | backend          | CSV upload cap (default 100)                 |
| `SMTP_*`                          | backend          | Password-reset emails (optional)             |
| `SENTRY_DSN`, `DD_API_KEY`        | backend          | Error tracking / APM (optional)              |
| `NEXT_PUBLIC_API_URL`             | frontend         | Backend base URL — **baked in at build time** |

## License

Private — all rights reserved.
