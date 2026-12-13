# Box Office: Event Ticket Booking System

My submission for the Incubyte TDD kata. People register, browse and search upcoming events (concerts, conferences, sports, theatre), book tickets and cancel them. An admin creates, edits and deletes events and adds seats.

Everything was built test-first. The git history shows a `test(...)` commit (red) before each `feat(...)` commit (green), with `refactor(...)` commits where they were worthwhile.

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Run it locally](#run-it-locally)
- [API](#api)
- [Business rules](#business-rules)
- [Screenshots](#screenshots)
- [Test report](#test-report)
- [My AI Usage](#my-ai-usage)
- [Known limitations](#known-limitations)

## Features

**Users**
- Register, log in and log out. Sessions survive a page reload through a refresh-token cookie.
- See upcoming events as ticket-stub cards, soonest first.
- Search by name or venue, and filter by category, date range and price range. The filters are kept in the URL.
- Book 1 or more tickets with a stepper that shows a live total.
- My Bookings: every booking with its status. A confirmed booking can be cancelled before the event starts.

**Admin** (one account, created by a seed script)
- Create, edit and delete events. Deleting an event cancels its bookings with the reason "Event cancelled".
- Add seats to an event.
- See all events, past ones included.

**Everyone**
- Light and dark themes.
- Layouts from phone to desktop.
- Keyboard and screen-reader friendly: skip link, labelled controls, 44px touch targets.

## Tech stack

| Part | Choices |
|---|---|
| Backend | Node 24, TypeScript (strict, ESM), Express 5, Drizzle ORM, PostgreSQL 17, zod, jose (JWT), argon2id |
| Frontend | React 19, Vite, Tailwind CSS v4, React Router 8 |
| Tests | Vitest, Supertest against a real Postgres test database, React Testing Library, user-event, MSW |
| Quality | ESLint, `tsc --noEmit`, dependency-cruiser (module boundary rules) |

## Architecture

The app is an npm-workspaces monorepo with `backend/` and `frontend/`.

**Backend.** A modular monolith with one folder per feature: `auth/`, `events/`, `bookings/`, and `shared/` for errors, validation and the clock.
- Each feature follows `routes → service → repository`.
- `createApp({ db, clock, config })` builds the Express app. Tests inject a fixed clock and a test database.
- Errors always have the shape `{ "error": { "code", "message", "fields?" } }`.
- Money is stored as integer paise and returned as rupees.
- **No overselling:** a booking is a single conditional `UPDATE events SET seats_available = seats_available - n WHERE seats_available >= n AND starts_at > now AND deleted_at IS NULL`. A cancel is a conditional `UPDATE` on `status = 'confirmed'` plus the seat release, in one transaction. Tests fire 10 simultaneous requests for the last seat and check that exactly one wins.
- **Module boundaries:**
  - `bookings/` may import `events/`, never the other way round.
  - When an event is deleted, `events/` calls an injected `onEventDeleted(eventId, tx)` hook, and `bookings/` cancels the bookings.
  - dependency-cruiser enforces these rules in `npm run lint:boundaries`.
- **Auth:**
  - Access token: a 15-minute JWT (`sub` and `role`).
  - Refresh token: a random 32-byte value, stored only as a SHA-256 hash. It lives in an HttpOnly, SameSite=Strict cookie and is rotated on every use. Reusing an old one revokes all of that user's sessions.
  - Passwords are hashed with argon2id.

**Frontend.** The frontend uses feature folders too: `features/auth`, `features/events`, `features/bookings`, `features/admin`.
- Shared components live in `ui/`.
- All API calls go through one client that adds the access token. When the token expires, the client refreshes once and retries the request.
- The same boundary rules are enforced for the frontend.

The design notes are in [.claude/DESIGN.md](.claude/DESIGN.md), the requirements in [docs/specs/](docs/specs/), and the boundary rules in [.claude/BOUNDARIES.md](.claude/BOUNDARIES.md).

## Run it locally

You need Node 24 and Docker.

```bash
npm install
npm run db:up                               # Postgres 17 on host port 5434 (creates ticketing and ticketing_test)
cp backend/.env.example backend/.env        # then set JWT_SECRET and the ADMIN_* values
npm run db:migrate -w backend
npm run seed:admin -w backend               # creates or updates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run seed:events -w backend              # optional: sample events
npm run dev                                 # frontend http://localhost:5173, API http://localhost:3000
```

Open http://localhost:5173, register a user, or log in with the admin credentials from `.env`.

### Scripts

| Script | What it does |
|---|---|
| `npm run db:up` / `db:down` | Start or stop the Postgres container |
| `npm run dev` | Backend and frontend together (Vite proxies `/api` to the backend) |
| `npm test` | All tests in both workspaces (the API tests use `TEST_DATABASE_URL`) |
| `npm run typecheck` | `tsc --noEmit` in both workspaces |
| `npm run lint` | ESLint in both workspaces |
| `npm run lint:boundaries` | Module boundary check |

## API

Every endpoint except register, login, refresh and logout needs `Authorization: Bearer <access token>`.

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | anyone | `{ name, email, password }` |
| POST | `/api/auth/login` | anyone | returns an access token and sets the refresh cookie |
| POST | `/api/auth/refresh` | cookie | rotates the refresh token |
| POST | `/api/auth/logout` | cookie | |
| GET | `/api/events` | user | upcoming events, soonest first |
| GET | `/api/events/search` | user | `q`, `category` (repeatable), `from`, `to`, `minPrice`, `maxPrice` |
| POST | `/api/events` | admin | create |
| PUT | `/api/events/:id` | admin | edit (seats are only changed through add-seats) |
| DELETE | `/api/events/:id` | admin | soft delete, which cancels the event's bookings |
| POST | `/api/events/:id/add-seats` | admin | `{ seats }` |
| GET | `/api/admin/events` | admin | all events, with `isPast` |
| POST | `/api/events/:id/book` | user | `{ tickets }` → 201 booking |
| GET | `/api/bookings/me` | user | the caller's bookings, newest first |
| POST | `/api/bookings/:id/cancel` | owner | |

Error codes:

| Status | Codes |
|---|---|
| 400 | `VALIDATION_FAILED` (with `fields`), `MALFORMED_JSON` |
| 401 | `INVALID_CREDENTIALS`, `SESSION_EXPIRED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `EVENT_CODE_TAKEN`, `EVENT_STARTED`, `NOT_ENOUGH_SEATS`, `ALREADY_CANCELLED` |

## Business rules

Each rule below has at least one API test against a real database.

- **Event code:** 3 to 20 letters, digits or hyphens. It is stored in uppercase and must be unique, ignoring case.
- **Tickets:** a whole number of at least 1, and no more than the seats available.
- **Booking:**
  - Events that have started (start time ≤ now) can't be booked.
  - A booking stores the user, event, tickets, `total = price at booking time × tickets`, `bookedAt` and `status`.
  - Changing an event's price later doesn't change existing bookings.
- **Cancelling:**
  - Only the person who made the booking can cancel it.
  - It is only possible before the event starts, and only once.
  - The tickets go back to the seats.
- **Admin rules:**
  - Only an admin can create, edit or delete events or add seats.
  - An event can't be edited once it has started, and its start time can only be moved into the future.
  - Deleting an event is a soft delete. Its confirmed bookings become cancelled with the reason "Event cancelled".
- **Search:** filters combine with AND, ranges are inclusive, and results include only upcoming events, soonest first.

## Screenshots

All screenshots are in [docs/screenshots/](docs/screenshots/), in light and dark themes at desktop (1280px) and phone (390px) widths.

| | Light | Dark |
|---|---|---|
| Sign in | ![Sign in, light](docs/screenshots/login-light-desktop.png) | ![Sign in, dark](docs/screenshots/login-dark-desktop.png) |
| Events | ![Events, light](docs/screenshots/events-light-desktop.png) | ![Events, dark](docs/screenshots/events-dark-desktop.png) |
| Search and filters | ![Search, light](docs/screenshots/search-light-desktop.png) | ![Search, dark](docs/screenshots/search-dark-desktop.png) |
| My Bookings | ![My Bookings, light](docs/screenshots/bookings-light-desktop.png) | ![My Bookings, dark](docs/screenshots/bookings-dark-desktop.png) |
| Admin: events | ![Admin, light](docs/screenshots/admin-light-desktop.png) | ![Admin, dark](docs/screenshots/admin-dark-desktop.png) |
| Admin: add event | ![Add event, light](docs/screenshots/admin-form-light-desktop.png) | ![Add event, dark](docs/screenshots/admin-form-dark-desktop.png) |

Phone:

| Events | Search | My Bookings | Admin |
|---|---|---|---|
| <img src="docs/screenshots/events-light-mobile.png" width="190" alt="Events on a phone, light"> | <img src="docs/screenshots/search-dark-mobile.png" width="190" alt="Search on a phone, dark"> | <img src="docs/screenshots/bookings-dark-mobile.png" width="190" alt="My Bookings on a phone, dark"> | <img src="docs/screenshots/admin-light-mobile.png" width="190" alt="Admin on a phone, light"> |

## Test report

These results come from a run on 13 Dec 2026 with Node 24.24 and PostgreSQL 17.

```
$ npm test
backend   25 test files   101 tests passed
frontend  16 test files    85 tests passed
          41 test files   186 tests passed, 0 failed

$ npm run typecheck        clean
$ npm run lint             clean
$ npm run lint:boundaries  no dependency violations (backend 48 modules, frontend 64 modules)
```

Coverage (`vitest run --coverage`, V8 provider, test files excluded):

| Workspace | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| Backend | 88.0% | 85.7% | 92.0% | 89.8% |
| Frontend | 87.6% | 73.4% | 88.5% | 90.3% |

The backend numbers include the entry scripts (`server.ts` and the two seed CLIs). They are thin wiring code with no tests of their own. The logic behind the seed scripts is tested through `seedAdmin` and `seedSampleEvents`.

**How the tests are organised**

- **Backend API tests** (`*.api.test.ts`) drive the real Express app with Supertest against a real Postgres test database. The database is reset before each test, and an injected fixed clock makes "past" and "future" deterministic.
- **Race tests** fire simultaneous requests through a pool of 20 connections:
  - 10 buyers for the last seat give exactly one 201.
  - 8 × 2 tickets for 5 seats sell exactly 4.
  - 5 simultaneous cancels return the seats once.

  The tests were checked by temporarily breaking the code (read-then-write instead of the conditional update). They failed, as they should.
- **Backend unit tests** cover pure pieces such as the admin seed rules and the sample events.
- **Frontend tests** render whole screens with React Testing Library and user-event. The network is mocked with MSW at the HTTP level, and assertions are on what the user sees (roles, labels, text).

**TDD in the history**

The history has 345 commits: 175 `test`, 128 `feat`, 15 `refactor`, 3 `fix`, 13 `docs` and 7 `chore`.
- Each behaviour starts with a failing `test(...)` commit, followed by the `feat(...)` commit that makes it pass.
- Where a new test passed straight away, because an earlier change already covered it, the commit message says so ("passes on arrival").
- Bugs found in review were fixed the same way, with a failing test first. Examples:
  - a malformed refresh cookie that caused a 500
  - a ticket count over the Postgres integer range that caused a 500
  - a too-small "Try again" button

## My AI Usage

> **Note:** I'm filling this section in with my own reflections before submitting. The facts below are accurate.

**Tools**
- **Claude Code** (Anthropic's coding agent) in VS Code, with Claude Opus 5.5 as the main session.
- **[Bee](https://github.com/incubyte/ai-plugins/tree/main/bee)**, Incubyte's Claude Code plugin for spec-driven, test-first development. I used its `/bee:sdd` workflow.
- **Claude Sonnet 5.5** for the build agents in the later phases, chosen for speed.

**How I used them**
1. **Discovery and design.** Bee's discovery and design agents interviewed me. I answered every product and design question myself:
   - booking rules
   - what happens to bookings when an event is deleted
   - refresh tokens in an HttpOnly cookie instead of localStorage
   - the "quiet box office" look: terracotta accent, ticket-stub cards, both themes

   The results are [docs/specs/event-ticket-booking-discovery.md](docs/specs/event-ticket-booking-discovery.md) and [.claude/DESIGN.md](.claude/DESIGN.md).
2. **Specs and architecture.** The AI turned those answers into specs with testable acceptance criteria and into an architecture note. I reviewed them before any code was written.
3. **Building.**
   - Bee's TDD agents wrote one failing test, committed it, then wrote the code to pass it and committed again.
   - At first I made every commit myself from commands the AI gave me. When that became the bottleneck, I let the agents commit directly.
   - Every commit made with AI help carries a `Co-Authored-By: Claude ...` trailer.
   - For the last phases, one agent built the backend in a separate git worktree while another built the frontend. I merged the two afterwards.
4. **Verification.** After each slice, a Bee verifier agent reviewed the tests and code against the spec. It found real problems:
   - weak tests
   - an error handler that leaked details
   - a 500 on a malformed cookie
   - a 500 on a huge ticket count
   - a touch target below 44px

   Each was fixed test-first.
5. **Checking it really runs.** Running the app for screenshots showed the backend had no `server.ts` entry point. Every test built the app in-process, so none of them noticed. That gap was only caught by starting the real app.

**Reflection**
- *To be written by me.*

**Raw chat exports** of every AI session are in [prompts/](prompts/), unedited.

A note on commit trailers: the kata asks for two blank lines before the trailer. Git collapses consecutive blank lines in commit messages, so the trailers have one.

## Known limitations

- Not deployed. The app runs locally with the steps above.
- The search box sends a request on every keystroke (no debounce).
- If two browser tabs refresh the session at exactly the same moment, one of them can be signed out, because refresh tokens are single-use.
- The admin role is read from the access token, which lasts 15 minutes, so a role change takes effect on the next refresh.
- A deleted event's code stays reserved.
