# Architecture: Event Ticket Booking System (final)

The developer chose the recommended option on all 9 architecture questions. Binding developer constraint: everything is built TEST-FIRST via ping-pong TDD, with separate red, green and refactor commits, after a Slice 0 scaffold.

## Architecture

**Pattern**
- A modular monolith built from feature folders.
- Each backend module has three thin layers: routes → service → repository.
- The frontend is component-based, also organised by feature.
- No hexagonal ports and no repository interfaces. Only two abstractions are justified today:
  - `Clock`: it already has two real implementations, the system clock and a fixed clock for tests.
  - The `onEventDeleted` callback, which keeps `events/` from importing `bookings/`.

**Start with**
- An npm-workspaces monorepo with `backend/` and `frontend/`, and PostgreSQL 17 in docker compose.
- A Slice 0 scaffold (tooling only, no behaviour) before Slice 1's first red test.
- In Phase 1, `events/` has no service file: the route calls `listUpcomingEvents(db, now)` in the repository directly. `events.service.ts` arrives with the Phase 2 rules.

### Backend stack
- **Runtime and language:** Node 24 LTS, TypeScript (strict, ESM). `tsx` for dev with watch, `tsc` for the build.
- **Framework:** Express 5 (errors thrown in async handlers reach the error middleware).
- **Data:** Drizzle ORM on `pg` (node-postgres). drizzle-kit generates SQL migrations into `backend/drizzle/`.
- **Database:** PostgreSQL 17, with:
  - a unique index on `lower(email)`
  - a unique index on `code`
  - `CHECK (seats_available >= 0)`
  - `CHECK (price_minor >= 0)`
- **Validation:** zod at the HTTP boundary only. A failed parse becomes `VALIDATION_FAILED` with a `fields` map.
- **Access token:** a JWT signed with `jose`.
  - 15 minutes, carrying `sub` (user id) and `role`.
  - Verified with `currentDate: clock.now()`, so tests control expiry.
- **Refresh token:** an opaque random 32-byte value.
  - Only its SHA-256 hash is stored, with a 7-day expiry.
  - Rotated on every use.
  - `rotated_at` and `revoked_at` are separate columns. Reuse of a rotated token (`rotated_at` set) revokes all of that user's tokens. A token revoked by logout (`revoked_at` only) is just rejected.
- **Passwords:** argon2id via `@node-rs/argon2`.
- **Cookies:** `cookie-parser`. The refresh cookie is `HttpOnly; Secure; SameSite=Strict; Path=/api/auth`, defined in one function (`auth/refresh-cookie.ts`). `COOKIE_SECURE` defaults to true and can be set to false locally for Safari.
- **Money:** stored as `price_minor INTEGER` (paise).
  - At the boundary, input of 0 or more with at most 2 decimals is converted to minor units.
  - The API exposes `price` as a number in rupees with at most 2 decimals.
  - Totals use integer arithmetic.
- **Atomic seat reservation (Phase 3):** one conditional statement inside the booking transaction:
  `UPDATE events SET seats_available = seats_available - $n WHERE id = $id AND seats_available >= $n AND starts_at > $now [AND deleted_at IS NULL] RETURNING price_minor, ...`
  - If zero rows come back, the event is re-read to pick the right error: not found, event started, or not enough seats.
  - The CHECK constraint is the safety net.
- **Boundary enforcement:** `dependency-cruiser` encodes BOUNDARIES.md:
  - `events` must not import `bookings`
  - `shared` imports no module
  - no module imports `app.ts`
  - no cycles

  Run it with `npm run lint:boundaries`.

### Backend testing
- **Runner:** Vitest with two `projects`:
  - `unit`: pure logic, files in parallel, no database.
  - `api`: Supertest against `createApp({ db, clock, config })` and the real `ticketing_test` database. Runs with `fileParallelism: false`, because tests truncate shared tables.
- **Database lifecycle:**
  - `test/global-setup.ts` runs the Drizzle migrations once against `ticketing_test`.
  - `test/db.ts` exports `resetDb()`, which truncates every table with `RESTART IDENTITY CASCADE`. API tests call it in `beforeEach`.
  - Truncation, not per-test transaction rollback, because the race tests need several committing connections.
- **Time:** tests inject `fixedClock(...)` and never sleep. This covers 15-minute access expiry, 7-day refresh expiry and "starts exactly now".
- **Concurrency (Phases 3/4):** `Promise.all` of N Supertest requests, with the pg pool max at least N.
  - Booking: exactly one success, the rest get 409 `NOT_ENOUGH_SEATS`, and seats never drop below 0.
  - Cancel-twice: seats come back only once.
- **Coverage:** `@vitest/coverage-v8`, for the Phase 6 test report.

### Frontend stack
- **App:** Vite, React 19, TypeScript and React Router 7, used as a plain library rather than its framework mode.
- **Styling:** Tailwind v4 via `@tailwindcss/vite`, with CSS-first tokens in `src/index.css` exactly as in DESIGN.md.
- **Icons and fonts:** lucide-react, and `@fontsource` for Space Grotesk 500/600/700 and IBM Plex Sans 400/500/600.
- **Testing:** Vitest (jsdom), React Testing Library, `@testing-library/user-event`, `@testing-library/jest-dom`, and MSW 2. MSW handlers return the backend's error shape.
- **Server state:** plain `fetch` via `features/auth/api-client.ts`, plus small hooks such as `useUpcomingEvents`. No TanStack Query yet.
- **API types:** duplicated in each frontend feature's `types.ts`, per the BOUNDARIES rule to prefer duplication over coupling.
- **Prices:** `ui/format.ts` with `PRICE_LOCALE = 'en-IN'` and `CURRENCY = 'INR'`, 2 fraction digits, e.g. "₹1,499.00".
- **Dates:** a separate `Intl.DateTimeFormat` producing the spec's format, "Sat, 14 Mar 2026 · 19:30".

### Deployment topology
The app is same-origin everywhere, so the cookie stays exactly as the spec defines it, with no CORS and no CSRF surface.
- **Locally:** Vite on 5173 proxies `/api` to Express on 3000.
- **Production:** Express serves `frontend/dist` as static files with an SPA fallback, and handles `/api/*` itself. One service (Render, Railway or Fly) plus a managed Postgres. Static serving is added in Phase 6.
- **API base path:** the frontend always calls relative `/api/...`.

### Dev setup
- `docker-compose.yml`: `postgres:17-alpine` on 5432 with a named volume. `docker/postgres-init/01-create-test-db.sql` creates `ticketing_test` alongside `ticketing`.
- `backend/.env.example` lists:
  - `DATABASE_URL`, `TEST_DATABASE_URL`
  - `JWT_SECRET`
  - `COOKIE_SECURE=true`, `PORT=3000`
  - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`
- Root scripts:

| Script | What it does |
|---|---|
| `npm run db:up` / `db:down` | Start or stop the Postgres container |
| `npm run dev` | Backend and frontend together |
| `npm test` | Both workspaces |
| `npm run test:watch -w backend` | Backend tests in watch mode |
| `npm run test:watch -w frontend` | Frontend tests in watch mode |
| `npm run lint` | Lint |
| `npm run lint:boundaries` | dependency-cruiser boundary check |
| `npm run typecheck` | `tsc --noEmit` in both workspaces |

- Backend scripts: `db:generate`, `db:migrate`, `seed:admin`, `seed:events`.

## TDD workflow support (binding)

### Slice 0: scaffold (one `chore:` commit, or a few)
Tooling and empty wiring only. There is no product behaviour, so no test is owed.
- Root:
  - `package.json` with workspaces and scripts
  - `.nvmrc` (24), `.gitignore`
  - `docker-compose.yml` and `docker/postgres-init/`
  - a `README.md` skeleton with local setup
  - `prompts/`
- Backend:
  - `package.json`, `tsconfig.json`
  - `vitest.config.ts` with the `unit` and `api` projects and `passWithNoTests`
  - `drizzle.config.ts`, `.env.example`, `.dependency-cruiser.cjs`, ESLint config
  - `src/config.ts` (zod env parsing), `src/db/client.ts`
  - `test/global-setup.ts`, `test/db.ts`
- Frontend:
  - the Vite React-TS template, trimmed
  - `vite.config.ts` with the React and Tailwind plugins, the `/api` proxy and the test block (`jsdom`, `setupFiles`)
  - `src/test/setup.ts` (jest-dom, MSW server listen/reset/close)
  - `src/test/msw-server.ts`, and an empty `src/test/handlers.ts`
  - `src/index.css` holding only the DESIGN.md tokens. Tokens are configuration, not behaviour.
- Exit criteria:
  - `npm run db:up && npm test` passes with zero tests.
  - `npm run typecheck` and `npm run lint:boundaries` pass.

Not in the scaffold: `createApp`, the error handler, the theme script and every component. Each one is created by the green step of the first test that needs it.

### Ping-pong rhythm per slice
1. **Red:** one failing test, then a `test:` commit, e.g. `test(auth): register returns 201 with access token and user`.
2. **Green:** the minimum code to pass, then a `feat:` commit.
3. **Refactor:** clean up while the tests stay green, then a `refactor:` commit. Skip the commit if nothing changed.

Every AI-assisted commit ends with two blank lines and then the `Co-authored-by:` trailer.

A red test that fails only because a module or function doesn't exist yet is an acceptable red. Vitest doesn't type-check, so the test runs and fails on the missing export. Run `typecheck` after green.

### Order inside a slice
1. Backend API test first.
2. Then unit tests for the rules that emerge (validation, token rotation).
3. Then frontend component and page tests with MSW.

### Test placement
- Tests sit next to the code they test:
  - `*.test.ts` is a unit test (`unit` project).
  - `*.api.test.ts` is an HTTP plus database test (`api` project).
  - `*.test.tsx` is a frontend component or page test.
- Backend helpers in `backend/test/`:
  - `factories.ts`: `createUser`, `createEvent`
  - `auth-helpers.ts`: `registerAndLogin`, which returns a token and cookie
  - `clock.ts`: re-exports `fixedClock`
- Each test file sets up its own data. No test depends on seed output.

## File structure (Phase 1)

Root: `/Users/ishanthakkar/Desktop/incubyte_assessment/`
```
package.json            docker-compose.yml        .nvmrc   .gitignore   README.md
docker/postgres-init/01-create-test-db.sql
prompts/
```

Backend: `backend/`
```
package.json  tsconfig.json  vitest.config.ts  drizzle.config.ts  .env.example  .dependency-cruiser.cjs
drizzle/                                  # generated migrations
src/
  server.ts                               # reads config, creates pool, createApp, listen
  app.ts                                  # composition root: createApp({ db, clock, config })
  config.ts
  db/client.ts                            # pg Pool + drizzle()
  db/schema.ts                            # re-exports module tables for drizzle-kit
  shared/
    errors.ts                             # AppError, ValidationError, UnauthorizedError, ConflictError (code, status, fields?)
    error-handler.ts                      # AppError → { error: { code, message, fields? } }; unknown → 500
    validation.ts                         # zod issues → fields map
    clock.ts                              # type Clock; systemClock; fixedClock(date)
  auth/
    auth.tables.ts                        # users, refresh_tokens
    passwords.ts                          # hashPassword, verifyPassword
    access-tokens.ts                      # issueAccessToken, verifyAccessToken(clock)
    refresh-tokens.ts                     # generate, hash, expiry rules
    refresh-cookie.ts                     # set/clear cookie options in one place
    auth.repository.ts
    auth.service.ts                       # register, login, refresh (rotation + reuse detection), logout
    auth.routes.ts                        # POST /api/auth/register|login|refresh|logout
    authenticate.ts                       # guard: Bearer → req.user, else 401 SESSION_EXPIRED
    admin-seed.ts                         # seedAdmin(db, env) logic (testable)
    seed-admin.ts                         # script entry
    *.test.ts / *.api.test.ts
  events/
    events.tables.ts                      # events (code unique, category, starts_at, price_minor, seats_available)
    category.ts                           # CATEGORIES = concert | conference | sports | theatre
    events.repository.ts                  # listUpcomingEvents(db, now): starts_at > now, order by starts_at, name
    events.routes.ts                      # GET /api/events (authenticate)
    sample-events.ts                      # buildSampleEvents(now): 6-8 upcoming, 1 past, 1 sold out
    seed-sample-events.ts                 # insert … ON CONFLICT (code) DO NOTHING
    *.test.ts / *.api.test.ts
test/
  global-setup.ts  db.ts  factories.ts  auth-helpers.ts
```

Frontend: `frontend/`
```
package.json  tsconfig.json  vite.config.ts
index.html                                # inline pre-mount script: saved theme ?? prefers-color-scheme → .dark + color-scheme
src/
  main.tsx  index.css
  app/                                    # composition root (outside feature modules)
    router.tsx                            # routes, RequireAuth / RedirectIfSignedIn wrappers, return-to handling
    AppShell.tsx                          # skip link, header, wordmark, Events nav, user name + Admin badge, ThemeToggle, UserMenu, <main id>
  theme/
    theme.ts                              # read/apply/persist theme
    ThemeToggle.tsx
  ui/
    TicketStub.tsx  TicketStubSkeleton.tsx  CategoryChip.tsx  StatusBadge.tsx
    TextField.tsx  PasswordField.tsx  Button.tsx  Alert.tsx
    format.ts                             # formatPrice (en-IN, INR), formatEventDate
  features/auth/
    auth-api.ts                           # register, login, refresh, logout
    api-client.ts                         # in-memory token; on 401 → single in-flight refresh → retry once; failure → session-ended
    SessionProvider.tsx                   # useSession(): user, signIn, signOut; restores via refresh on load
    AuthLayout.tsx  RegisterPage.tsx  LoginPage.tsx  RequireAuth.tsx  RedirectIfSignedIn.tsx  UserMenu.tsx
    types.ts
  features/events/
    events-api.ts  useUpcomingEvents.ts  EventsPage.tsx  EventStubCard.tsx  types.ts
  test/
    setup.ts  msw-server.ts  handlers.ts
```

### Where each slice lands
- **Slice 1 (Register):**
  - Backend: `shared/*`, `app.ts`, `auth.tables.ts`, `passwords.ts`, `access-tokens.ts`, `refresh-tokens.ts`, `refresh-cookie.ts`, `register` in `auth.service.ts`, and `auth.routes.ts`.
  - Frontend: the `index.html` theme script, `theme/*`, `ui/TextField`, `ui/PasswordField`, `ui/Button`, `RegisterPage`, `AuthLayout`, `SessionProvider`, `app/AppShell` and `app/router`. The Events route is a placeholder `EventsPage` with only its `h1`.
- **Slice 2 (Login, protected pages, admin seed):**
  - Backend: `login` in the service and route, `admin-seed.ts`, `seed-admin.ts`.
  - Frontend: `LoginPage`, `RequireAuth`, `RedirectIfSignedIn`, return-to handling, the Admin badge in `AppShell`, and `ui/Alert`.
- **Slice 5 (Events dashboard), moved up:**
  - Backend: `authenticate.ts` (missing or invalid token gives 401), `events/*`, `seed-sample-events.ts`.
  - Frontend: `api-client.ts` (bearer token only for now), `events-api`, `useUpcomingEvents`, `EventsPage` (loading, empty and error states), `EventStubCard`, `ui/TicketStub`, `ui/TicketStubSkeleton`, `ui/CategoryChip`, `ui/StatusBadge`, `ui/format.ts`.
- **Slice 3 (Refresh):**
  - Backend: an expired-token test against `authenticate`, and `refresh` with rotation and reuse revocation.
  - Frontend: `SessionProvider` restores the session on load, `api-client` gains the 401 refresh-and-retry, and the "Your session has ended" redirect with return-to.
- **Slice 4 (Logout):**
  - Backend: `logout` revokes the current token, clears the cookie and always returns 204.
  - Frontend: `UserMenu` with "Log out", signing out through `SessionProvider`.

### Later phases (orientation)
- Phase 2: `auth/require-admin.ts`, `events/events.service.ts`, and `deleted_at` plus the `OnEventDeleted` type in `events/`.
- Phase 3 (grows in Phase 4): `bookings/` (tables, repository, service, routes, `cancelBookingsForDeletedEvent`).
- Phase 2: `features/admin/`. Phase 4: `features/bookings/`.

## Key boundaries
- **Database:** behind each module's repository functions. They are concrete, with no interfaces. Tests run against the real `ticketing_test`.
- **Time:** all "now" comes from `Clock`, injected through `createApp`. No `Date.now()` in domain code.
- **HTTP boundary:** zod validation and conversion from rupees to minor units. Code inside trusts its input.
- **Refresh cookie:** its settings live only in `auth/refresh-cookie.ts`.
- **Event deletion (Phases 2/3):**
  - `events/` declares `type OnEventDeleted = (eventId: string, tx: Tx) => Promise<void>` and receives it via `createEventsRouter({ db, clock, onEventDeleted })`.
  - `app.ts` passes in `bookings.cancelBookingsForDeletedEvent`.
  - It runs in the same transaction as the soft delete.
  - `events/` tests pass a spy; `bookings/` tests call the subscriber directly.
- **Frontend network:** every authenticated call goes through `features/auth/api-client.ts`. Components never call `fetch` directly.

## Dependency direction
- **Backend:**
  - `app.ts` imports `auth`, `events` and, later, `bookings`. It is the only place that wires modules together.
  - `bookings` may import `events`, `auth` and `shared`.
  - `events` may import `auth` and `shared`.
  - `auth` may import `shared`.
  - `shared` imports nothing.
  - Inside a module: routes → service → repository → tables.
  - dependency-cruiser enforces all of this.
- **Frontend:**
  - `app` imports `features/*`.
  - `features/events` imports `features/auth` and `ui`.
  - `features/auth` imports `ui`.
  - `ui` imports `theme`.
  - `theme` imports nothing.
  - Features never import other features, except `features/auth`.

## Evolution triggers
- When events gain real rules (Phase 2), extract `events/events.service.ts`.
- When booking or cancelling must update another screen (Phases 3-4), adopt TanStack Query for server state.
- When a second module needs to react to event deletion, replace the single callback with a subscriber list in `events/event-deleted.ts`.
- When "upcoming and not deleted" appears in more than one query (Phase 5), extract a shared Drizzle condition.
- When the race or cancel-twice test turns flaky, use `SELECT ... FOR UPDATE` for that path only.
- When API tests slow watch mode (over about 10 seconds), give each API test file its own schema or database and turn file parallelism back on.
- When end-to-end confidence is needed for the cookie and refresh flow, or for the Phase 6 screenshots, add Playwright against the single-origin build.
- When the app is deployed across two domains, put a proxy rewrite in front rather than switching to SameSite=None.

## Slice order
Final: **Slice 0 (scaffold) → 1 → 2 → 5 → 3 → 4**. The spec file has been reordered to match.

Why:
- Slice 3's access-token expiry check and its refresh-and-retry both need a protected endpoint. The first one, `GET /api/events`, comes from Slice 5.
- Every slice still releases on its own.
- Slice 0 comes first so that Slice 1's first commit can be a real red test.

[x] Reviewed
