# Spec: Event Ticket Booking System, Phase 1 (Walking Skeleton)

## Overview

A person can register or sign in, stay signed in with a short-lived access token and a rotating refresh token, and sign out. Once signed in, they can browse a read-only dashboard of upcoming events shown as ticket stubs. A seed script creates the single admin from environment settings, and a separate seed command adds sample events, because creating events through the app only arrives in Phase 2.

Sources: `docs/specs/event-ticket-booking-discovery.md` (approved), `.claude/DESIGN.md`, `.claude/BOUNDARIES.md`. The stack and frameworks are decided in the architecture step, not here.

## Decisions and Assumptions (visible for review)

Developer answers from the spec interview:
- **Sample data:** a separate sample-events seed command that can be re-run. It inserts 6-8 upcoming events across all four categories, dated relative to now, plus one past event and one sold-out event. Running it again adds no duplicates, matching on event code.
- **Admin seed:** can be re-run. If an account with the admin email already exists, it is made admin and its password is reset from `.env`. Missing variables stop the seed with an error that names them.
- **Registration fields:** name, email and password. The header shows the user's name, plus an "Admin" badge for the admin.
- **Credentials:** the email must have a valid format, is unique and is compared ignoring case. The password needs at least 8 characters, with no other rules. A failed login always says "Invalid email or password".
- **Read-only stub panel:** price, a "<n> seats left" badge or a "Sold out" badge. No ticket stepper and no Book button in Phase 1.
- **Navigation:** only the "Events" link appears in Phase 1.
- **Redirects:** logged-out visitors go to login, then return to the page they asked for (Events if none). Signed-in users who open /login or /register are sent to Events.

Assumptions (the developer raised no objection):
- "Upcoming" means the start time is strictly after now. An event starting exactly now counts as started. "Now" comes from the controllable clock.
- Events with the same start time are ordered by name, A to Z.
- `GET /api/events` without a valid access token is rejected as "not logged in" (401) in the standard error shape.
- Sold-out upcoming events still appear in the list.
- Registration ignores any role sent in the request. Registering never creates an admin.

Spec-writer assumptions (not yet confirmed by the developer; flagged for review):
- Logout always succeeds and clears the cookie, even when the refresh token is missing, expired or already revoked.
- Logging out ends only the current session. The user's other signed-in browsers stay signed in.
- The price is shown with two decimals. The currency symbol is chosen in the architecture step.

## Slice 1: Register and land in the app

- [x] The register screen has labelled Name, Email and Password fields. Each label is visible above its field.
- [x] The password field has a show/hide toggle with an accessible label.
- [x] Submitting a valid name, email and password signs the user in and takes them to the Events page.
- [x] Shows an inline error under Name when the name is blank.
- [x] Shows an inline error under Email when the email is not a valid address.
- [x] Shows an inline error under Password when the password is shorter than 8 characters.
- [x] Shows "Email already registered" under Email when the email is already in use, ignoring case (`Ana@Example.com` matches `ana@example.com`).
- [x] Each inline error has an icon and text, and marks its field as invalid for assistive technology.
- [x] The app shell header shows the wordmark, an "Events" nav link, the user's name and a theme toggle. The page also has a "Skip to content" link.
- [x] The theme toggle switches between light and dark themes. Its accessible label names the theme it will switch to.
- [x] On the first visit the theme follows the system preference. After a toggle, the chosen theme persists across reloads.
- [x] The register API returns an access token and the new user (id, name, email, role "user"), and sets the refresh-token cookie.
- [x] A role sent in the register request is ignored. The new account always has the role "user".
- [x] The password is never returned by any endpoint and is never stored in plain text.

## Slice 2: Log in, protected pages and the seeded admin

- [x] The login screen has labelled Email and Password fields, a password show/hide toggle, and a link to the register screen. The register screen links back to login.
- [x] Valid credentials sign the user in and return them to the page they originally asked for.
- [x] Valid credentials go to the Events page when no page was originally requested.
- [x] Email matching ignores case when logging in.
- [x] A wrong password shows "Invalid email or password" in an alert banner at the top of the form.
- [x] An unknown email shows the same "Invalid email or password" message.
- [x] A logged-out visitor who opens any app page is sent to the login screen.
- [x] A signed-in user who opens /login or /register is sent to the Events page.
- [x] A registered user can still log in after the backend restarts, so data persists.
- [x] The admin seed creates an admin account from the email, password and name in `.env`. The admin can log in, and the header shows an "Admin" badge next to their name.
- [x] Running the admin seed again creates no second account.
- [x] If an account with the admin email already exists, the admin seed makes it admin and resets its password to the value in `.env`.
- [x] The admin seed stops with an error naming each missing variable when any admin setting is absent, and changes no accounts.

## Slice 5: Upcoming events dashboard (read-only)

- [x] The Events page lists upcoming events as ticket-stub cards, soonest first.
- [x] Each card shows a category chip (icon and label), the event name, the venue, the date and time (e.g. "Sat, 14 Mar 2026 · 19:30"), the event code, the price with two decimals and a "<n> seats left" badge.
- [x] A sold-out upcoming event appears with a "Sold out" badge (icon and label) instead of the seats-left badge.
- [x] Cards show no ticket stepper and no Book button.
- [x] Skeleton stubs show while the events are loading.
- [x] When there are no upcoming events, the page shows a ticket icon and the message "No upcoming events yet".
- [x] When loading fails, the page shows an alert with an icon, a message and a "Try again" button. "Try again" reloads the list.
- [x] The events API returns only events whose start time is strictly after now. An event starting exactly now is excluded.
- [x] The events API orders events by start time, soonest first, and orders events with the same start time by name.
- [x] The events API is rejected as "not logged in" without a valid access token.
- [x] The sample-events seed inserts 6-8 upcoming events covering all four categories, one past event and one sold-out event. All dates are relative to the time it runs.
- [x] Running the sample-events seed again adds no event whose code already exists.

## Slice 3: Staying signed in (refresh)

- [x] Reloading the page keeps a signed-in user signed in without re-entering credentials.
- [x] The access token is never written to localStorage or sessionStorage.
- [x] When a request is rejected because the access token expired, the app refreshes once and retries the request without the user noticing.
- [x] When the refresh fails, the user is sent to login with the message "Your session has ended, please sign in again".
- [x] After signing in again from that message, the user returns to the page they were on.
- [x] A protected request with an access token older than 15 minutes is rejected as "not logged in".
- [x] Refresh exchanges a valid refresh token for a new access token and a new refresh token.
- [x] A refresh token that has been exchanged is rejected if used again.
- [x] Reusing an exchanged refresh token also revokes all of that user's refresh tokens, so every one of their sessions must log in again.
- [x] Refresh is rejected as "not logged in" when the refresh token is missing, malformed, or older than 7 days.

## Slice 4: Log out

- [x] The user menu in the header has a "Log out" action.
- [x] Choosing "Log out" ends the session and shows the login screen.
- [x] After logging out, reloading the page does not restore the session.
- [x] Logout revokes the current refresh token, and a later refresh with it is rejected as "not logged in".
- [x] Logout clears the refresh-token cookie.
- [x] Logging out in one browser leaves the same user's other sessions signed in.
- [x] Logout succeeds and clears the cookie even when the refresh token is missing or already revoked.

## API Shape (indicative)

Errors use the settled shape `{ "error": { "code", "message", "fields?" } }` with the discovery doc's status table: 400 invalid input, 401 not logged in or session expired, 409 conflict.

```
POST /api/auth/register   { name, email, password }
  → 201 { accessToken, user: { id, name, email, role: "user" } }  + Set-Cookie refresh token
  → 400 VALIDATION_FAILED (fields: name | email | password)
  → 409 EMAIL_TAKEN (fields: email)

POST /api/auth/login      { email, password }
  → 200 { accessToken, user: { id, name, email, role } }  + Set-Cookie refresh token
  → 401 INVALID_CREDENTIALS "Invalid email or password"

POST /api/auth/refresh    (refresh-token cookie)
  → 200 { accessToken, user }  + Set-Cookie new refresh token
  → 401 SESSION_EXPIRED

POST /api/auth/logout     (refresh-token cookie, optional)
  → 204 + cookie cleared

GET /api/events           (Authorization: access token)
  → 200 [ { id, code, name, venue, category, startsAt, price, seatsAvailable } ]
  → 401 SESSION_EXPIRED
```

Access token: valid for 15 minutes, carries the user id and role, and the frontend holds it in memory only. Refresh token: valid for 7 days, rotated on every use, sent as an httpOnly, Secure, SameSite=Strict cookie scoped to `/api/auth`, and stored server-side only as a hash. The architecture step decides the cross-domain cookie setup.

Category values: `concert | conference | sports | theatre`.

## Out of Scope (Phase 1)

- Creating, editing or deleting events and adding seats (Phase 2). Data comes only from the sample-events seed.
- Booking, the ticket stepper and the Book button (Phase 3).
- My Bookings and cancellation, and the "My Bookings" and "Admin" nav links (Phases 4 and 2).
- Search and filters, including the filter sidebar, drawer and chips (Phase 5).
- Showing past events anywhere in the user-facing app.
- Password reset, email verification, social login, changing name or email, and deleting an account.
- More than one admin, promoting users to admin, and admin self-registration.
- Rate limiting and account lockout on login.
- Screenshots, the test report, "My AI Usage" and deployment (Phase 6). Phase 1 only needs the README skeleton with local setup for the backend and frontend.

## Technical Context

- **Build:** test-first with ping-pong TDD, with separate red, green and refactor commits. AI-assisted commits end with a `Co-authored-by:` trailer.
- **Backend modules (BOUNDARIES.md):**
  - `shared/`: error shape, validation helpers and the controllable clock.
  - `auth/`: User, Role, passwords, tokens, the guards, and the admin seed.
  - `events/`: Event, Category, the upcoming listing, and the sample-events seed.
  - `events/` never imports `bookings/` (no `bookings/` code exists in Phase 1).
- **Frontend modules:**
  - `theme/`: tokens and the theme toggle, including the pre-mount `.dark` script.
  - `ui/`: the ticket-stub card, badges, category chip, form fields, alerts and skeletons.
  - `features/auth/`: the screens and the session.
  - `features/events/`: the dashboard.
- **Design (DESIGN.md):**
  - Split-layout auth screens from `lg` up.
  - Ticket stubs: dashed perforation and masked notches.
  - Rounded 44px buttons and a 44x44 theme toggle.
  - Colour is always paired with an icon and a label.
  - AA contrast in both themes.
  - Motion respects `prefers-reduced-motion`.
  - No horizontal scroll at 375, 768, 1024 or 1440px.
- **Data:** a real persistent database (the assessment does not allow in-memory storage).
- **Risk level:** MODERATE. Auth and session handling are the most sensitive part of this phase.

[x] Reviewed
