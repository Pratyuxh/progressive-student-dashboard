# Progressive Student Dashboard

Full-stack app for tracking student progress across courses, surfacing study-time trends, completion mix, adaptive next-step suggestions, and mentor-wide visibility. Built with **React (Vite)**, **Node.js (Express)**, and **MySQL**.

## Prerequisites

- Node.js 20+
- MySQL 8.x (local or Docker)

## Quick start

### 1. Database

Create a database user if needed, then apply the schema:

```bash
mysql -u root -p < server/db/schema.sql
```

### 2. Environment

Copy `server/.env.example` to `server/.env` and set `MYSQL_PASSWORD`, `JWT_SECRET`, and optionally `CLIENT_ORIGIN`.

```bash
cp server/.env.example server/.env
```

### 3. Install dependencies

From the repo root:

```bash
npm install
npm install --workspace server
npm install --workspace client
```

Or install the root dev tool and workspaces together:

```bash
npm install
```

### 4. Seed sample data

```bash
npm run seed
```

Demo accounts (password **`password123`**):

| Role    | Email           |
|---------|-----------------|
| Mentor  | `mentor@demo.edu` |
| Student | `jamie@demo.edu` |
| Student | `river@demo.edu` |

### 5. Run the stack

Terminal A — API (port **4000**):

```bash
npm run dev --workspace server
```

Terminal B — UI (port **5173**, proxies `/api` to the server):

```bash
npm run dev --workspace client
```

Or from root (requires `concurrently`, installed via root `npm install`):

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), sign in as a student or mentor, and explore the dashboards.

### Production API URL

If the UI is not served from Vite’s dev proxy, set `client/.env`:

```env
VITE_API_URL=https://your-api-host
```

## Features

- **Email + password auth** with JWT; roles **student** and **mentor**
- **Student dashboard**: completed lessons, hours studied, per-course progress bars, **line chart** (study minutes over time), **donut chart** (time share by course), **adaptive recommendations**
- **Activity API** for `lesson_view`, `lesson_time`, `lesson_complete`, and generic events
- **CSV export** of lesson-level progress (`GET /api/export/progress.csv`)
- **Mentor dashboard**: cohort table and per-student drill-down
- **Responsive** layout (Tailwind breakpoints)
- **Tests**: Jest (server recommendation logic), Vitest (client helpers)

## Documentation

- [docs/API.md](docs/API.md) — HTTP API reference

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Dev API + Vite (root) |
| `npm run seed` | Truncate & reload demo data |
| `npm run test` | Server Jest + client Vitest |

## Project layout

- `server/` — Express API, MySQL access, seed script
- `client/` — React SPA (Vite + Tailwind + Recharts)
- `server/db/schema.sql` — canonical DDL
