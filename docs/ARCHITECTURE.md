# QueueLess – System Architecture

## 1. Overview
QueueLess is a multi-tenant digital queue management SaaS platform enabling customers to join queues via QR codes without creating an account, track their live token position over WebSockets (with polling fallback), and enabling businesses and staff to operate counters, estimate wait times with statistical queue intelligence, and monitor real-time analytics.

## 2. Monorepo Structure
```
Queue/
├── frontend/                  # React + Vite + TypeScript + Tailwind CSS
│   ├── src/
│   │   ├── components/        # Reusable UI primitives (warm cream / forest green design system)
│   │   ├── pages/             # Route-level pages (Public, Auth, Owner, Staff, Customer Tracking)
│   │   ├── layouts/           # PublicLayout, DashboardLayout, TrackingLayout
│   │   ├── features/          # Feature-scoped modules (queue, analytics, qr, intelligence)
│   │   ├── hooks/             # Custom hooks (useWebSocket, useQueueLive, useAuth)
│   │   ├── services/          # Typed API client and endpoint wrappers
│   │   ├── context/           # AuthContext, ToastContext
│   │   ├── types/             # TypeScript domain types
│   │   ├── utils/             # Formatters, time helpers, validation
│   │   └── styles/            # Tailwind v4/v3 theme tokens & typography
│   ├── public/
│   └── package.json
├── backend/                   # FastAPI + SQLAlchemy 2.0 + Pydantic v2 + Alembic
│   ├── app/
│   │   ├── api/               # Versioned REST routers (/api/v1/...)
│   │   ├── core/              # Settings, security (JWT/bcrypt), rate limiting, exceptions
│   │   ├── db/                # Engine, SessionLocal, Base
│   │   ├── models/            # SQLAlchemy ORM models
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   ├── services/          # Business logic, queue engine, intelligence, analytics, QR
│   │   ├── repositories/      # Data access helpers
│   │   ├── websocket/         # ConnectionManager and live broadcast topics
│   │   ├── middleware/        # Security headers, request logging, CORS
│   │   └── main.py            # FastAPI application entrypoint
│   ├── alembic/               # Database migrations
│   ├── tests/                 # Pytest unit, integration, auth, and concurrency tests
│   └── requirements.txt
├── docs/                      # Architecture, checklist, and deployment guides
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

## 3. Core Data Model
- `users`: Global accounts (`customer`, `business_owner`, `staff`, `admin`) with bcrypt password hashes.
- `businesses`: Tenant organizations with unique slugs, category, address, timezone, and contact details.
- `business_members`: Links users to businesses with role and membership status.
- `staff`: Staff assignments to businesses and default counters.
- `services`: Bookable/queueable service types per business (e.g., General Consultation, Lab Test) with prefix (`A`, `B`, etc.) and target duration.
- `counters`: Physical or virtual service desks per business, linked to staff and queues.
- `queues`: Operational queues for a service/counter with status (`active`, `paused`, `closed`), capacity, and daily token sequence counter.
- `queue_tokens`: Issued customer tokens (`waiting`, `called`, `serving`, `completed`, `cancelled`, `skipped`), tracking public tracking code (`tracking_token`), guest name/phone (optional), timestamps (`joined_at`, `called_at`, `served_at`, `completed_at`), and concurrency-safe sequence numbers.
- `queue_events`: Immutable audit trail of every token and queue state transition.
- `notifications`: In-app notification records for token calls, wait alerts, and system events.
- `business_settings`: Per-business configuration (max queue size, auto-skip grace minutes, allow anonymous join, average service baseline, peak hour thresholds).

## 4. Real-Time & Concurrency Architecture
- **Concurrency-safe Token Generation**: Uses atomic database transactions with `SELECT ... FOR UPDATE` on PostgreSQL (and `BEGIN IMMEDIATE` / row-level lock serialization on SQLite) on the queue's sequence row plus a partial/conditional uniqueness check for active tokens (`waiting`, `called`, `serving`) per guest identifier/session key, preventing duplicate active tokens and sequence collisions under concurrent load.
- **State Machine**: Strict transition guard in `QueueService` ensuring only valid status changes (e.g., `waiting -> called -> serving -> completed`, `waiting/called -> skipped/cancelled`, `skipped -> called` via recall).
- **WebSockets + Polling Fallback**:
  - Public tracking rooms: `/ws/queues/{queue_id}` and `/ws/tokens/{tracking_token}`.
  - Staff/Owner authenticated room: `/ws/businesses/{business_id}` (verified with JWT token).
  - Automatic exponential-backoff reconnect on the client; falls back seamlessly to TanStack Query polling when WebSocket is disconnected.

## 5. Smart Queue Intelligence (Statistical & Explainable)
- Rolling historical average service duration (`completed_at - served_at`) combined with active counter count and current ahead count.
- Dynamic recalculation on every join, call, serve, complete, skip, or cancel.
- Long-wait anomaly detection comparing live waiting duration against `1.5x` historical p50/mean wait.
- Hourly volume aggregation for peak-hour identification.
- Service efficiency score (`served / (served + cancelled + skipped)` and throughput vs. target duration).
- Actionable recommendations generated directly from observed database metrics.
