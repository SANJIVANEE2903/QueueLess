# QueueLess Deployment Guide (Free-First Options)

## Option 1: Docker Compose (Local or VPS)
```bash
cp .env.example .env
# Edit .env and set a strong SECRET_KEY
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API & Swagger: `http://localhost:8000/docs`

## Option 2: Free Cloud Hosting (Render / Railway + Neon + Vercel)
1. **Database (Neon / Supabase Free Tier PostgreSQL)**:
   - Copy your PostgreSQL connection string as `DATABASE_URL=postgresql+psycopg://user:pass@host/db?sslmode=require`.
2. **Backend (Render Free Web Service or Railway)**:
   - Root directory: `backend`
   - Build command: `pip install -r requirements.txt`
   - Start command: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Set environment variables: `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, `PUBLIC_APP_URL`.
3. **Frontend (Vercel / Netlify / Cloudflare Pages Free Tier)**:
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` to your deployed backend URL.
