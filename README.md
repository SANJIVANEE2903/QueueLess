# QueueLess

**QueueLess** is a full-stack digital queue management SaaS platform that replaces physical waiting lines with QR-based check-ins, real-time token tracking, staff counter operations, explainable queue intelligence, and operational analytics.

## Tech Stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, React Router, TanStack Query, `qrcode.react`
- **Backend:** Python 3.10+, FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic, PyJWT, bcrypt, WebSockets, `qrcode`
- **Database:** PostgreSQL (production) / SQLite (zero-config local dev)

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Development Checklist](docs/DEVELOPMENT_CHECKLIST.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

## How to Run Locally

### 1. Backend (FastAPI + Alembic + Seed Data)
```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m app.db.seed
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
- API Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/v1/health`

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm run dev
```
- App URL: `http://localhost:5173`
- Live Demo Public Queue (after seeding): `http://localhost:5173/q/willow-a`
- Demo Owner Login: `owner@willowbrook.demo` / `DemoOwner123!`
- Demo Staff Login: `staff@willowbrook.demo` / `DemoStaff123!`

### 3. Running Tests
```powershell
# Backend tests (unit, auth, isolation, concurrency, analytics, WebSockets)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend tests & production build
cd frontend
npm test
npm run build
```
