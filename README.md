# Event Ticket Booking System

Incubyte TDD kata: an event ticket booking app built test-first.

## Stack

- Backend: Node 24, Express 5, TypeScript, Drizzle ORM, PostgreSQL 17
- Frontend: React 19, Vite, Tailwind v4, React Router 7

## Local setup

1. `nvm use` (Node 24)
2. `npm install`
3. `npm run db:up` (PostgreSQL on host port 5434, creates `ticketing` and `ticketing_test`)
4. `cp backend/.env.example backend/.env` and fill in the values
5. `npm run dev` (frontend on http://localhost:5173, API on http://localhost:3000)

## Scripts

| Script | What it does |
|---|---|
| `npm run db:up` / `db:down` | Start or stop the Postgres container |
| `npm run dev` | Backend and frontend together |
| `npm test` | Tests in both workspaces |
| `npm run lint` | Lint both workspaces |
| `npm run lint:boundaries` | Module boundary check (dependency-cruiser) |
| `npm run typecheck` | `tsc --noEmit` in both workspaces |

## My AI Usage

TODO
