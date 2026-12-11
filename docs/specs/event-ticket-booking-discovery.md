# Discovery: Event Ticket Booking System

## Why

This is the Incubyte TDD assessment (kata). The product is a small event box office. People sign up, browse upcoming concerts, conferences, sports and theatre events, book tickets and cancel them. An admin runs the events.

The product itself is the means. What gets graded is how it is built:
- test-first development with a visible Red-Green-Refactor commit history, especially for the backend rules
- clean, readable code
- a polished, responsive interface
- an honest account of how AI was used

So every rule in this document has to be clear enough to turn straight into a failing test.

The repository starts empty. The visual design has already been agreed (see `.claude/DESIGN.md`: a "quiet box office" look with ticket-stub event cards and light and dark themes).

## Who

- **Visitors / users**: register, log in, browse and search upcoming events, book tickets, see their bookings and cancel them before the event starts.
- **The admin**: a single account created by a seed script (credentials from environment settings). Registration never grants admin rights. The admin creates, edits and deletes events and adds seats. The admin can also book tickets like any user.
- **Assessors at Incubyte**: read the commit history, tests, code, README and test report, and use the running app.

## Success Criteria

- A user can go from registration to a confirmed booking, and later cancel it, without confusion and on any screen size.
- Seats can never be oversold, not even when two people race for the last seats.
- Every business rule in the assessment is covered by a meaningful automated test, and the git history visibly shows red, then green, then refactor for each one.
- Every invalid request gets a clear, consistent error and leaves the data unchanged.
- An assessor can clone the repo, follow the README and run the backend, the frontend and the tests locally.
- The README contains screenshots, a test report and a candid "My AI Usage" section. The `prompts/` folder holds the raw AI chat exports.

## Problem Statement

People need a simple, trustworthy way to find upcoming events and reserve seats, and the organiser needs to manage those events without breaking existing bookings. The system has to enforce the box-office rules without exceptions: no overselling, no booking events that have started, cancellation only by the person who booked and only before the event, and prices locked in at booking time. It also has to show, through its tests and commit history, that it was built test-first.

## Decisions (settled during discovery)

### Events
- **Event fields**:
  - a unique ID
  - an event code
  - name
  - venue
  - category
  - date and time
  - ticket price
  - seats available
- **Event code**: typed by the admin.
  - It is 3 to 20 characters of letters, digits and hyphens, e.g. `ROCK-2026`.
  - It is saved in uppercase, so case doesn't matter: `rock-2026` and `ROCK-2026` are the same code.
  - It can be changed when editing. Creating or editing an event with a code already in use is rejected with a clear error.
- **Category**: a fixed list. The options are concert, conference, sports and theatre.
- **Price**: 0 or more, with up to 2 decimals. Free events are allowed.
- **Name and venue** are required and can't be blank.
- **New events** must have a date and time in the future.
- **Editing an event**:
  - The date and time can only be moved to the future. Existing bookings stay confirmed.
  - An event that has already started can't be edited.
  - Changing the price affects new bookings only. Existing bookings keep the price and total they were booked at.
  - The edit form can't change seats. After creation, seats change only through "Add seats".
- **Add seats**: a whole number of at least 1, added to the seats available.
- **Deleting an event**:
  - The event disappears from all listings and searches.
  - Its confirmed bookings are automatically cancelled, and their seats are not returned because the event no longer exists.
  - Those bookings stay visible in "My Bookings", labelled "Event cancelled".

### Listing and search
- Users only see events that haven't started yet, in both the list and search. A date range can't pull past events back in.
- The admin management screen shows all events, with past ones clearly labelled.
- Results are sorted with the soonest event first.
- Search filters combine with AND:
  - One text box matches part of the name or the venue, ignoring case.
  - Several categories can be chosen. An event matching any of them counts.
  - The date range and price range include their end values, and either end can be left open.
- Sold-out upcoming events still appear, with a disabled "Sold out" button.

### Bookings
- The ticket count is a whole number, at least 1 and no more than the seats available. Anything else is rejected with a clear error, and the seats stay unchanged.
- An event that has started cannot be booked.
- A booking records:
  - the user
  - the event
  - the number of tickets
  - the total price (the price at booking time multiplied by the tickets)
  - the booking date and time
  - the status: confirmed or cancelled
- **No overbooking under a race**:
  - Checking the seats and taking them happen as one indivisible step.
  - When two requests compete for the last seats, exactly one succeeds. The other gets "Not enough seats".
  - Seats never go negative.
  - A test fires simultaneous requests to prove this.
- **No limit beyond the seats available.** A user can book the same event more than once, and each booking is a separate record. Admins can book too.
- **Cancellation**:
  - Only the user who made the booking can cancel it, and only before the event starts.
  - Cancelling marks the booking cancelled and returns its tickets to the seats available.
  - A booking can't be cancelled twice. Two cancel requests sent at the same moment get the same protection, so seats are returned only once.

### Errors
Every error has the same shape:

```
{ "error": { "code": "EVENT_CODE_TAKEN", "message": "Event code already exists", "fields": { "code": "Event code already exists" } } }
```

- `fields` appears only for validation errors, so the interface can show each message next to its field.
- The status shows the kind of failure:

| Status | Meaning |
|---|---|
| 400 | invalid input |
| 401 | not logged in, or the session expired |
| 403 | not allowed (not admin, or not your booking) |
| 404 | not found |
| 409 | conflict: duplicate code, not enough seats, already cancelled, event started |

### Sessions (short-lived access token plus refresh token)
The developer chose a refresh-token flow. The defaults below are **assumptions for the developer to review** (see Open Questions):

- **Access token**:
  - Valid for 15 minutes.
  - Sent with every protected request.
  - It identifies the user and their role (user or admin).
  - The frontend keeps it in memory only, not in localStorage.
- **Refresh token**:
  - Valid for 7 days.
  - Delivered as an httpOnly, Secure, SameSite=Strict cookie, scoped to the `/api/auth` paths, so page scripts can't read it.
  - The server stores only a hashed copy, so it can be revoked.
- **Login and register**: both return an access token and set the refresh-token cookie. Register logs the user straight in.
- **Refresh** (`POST /api/auth/refresh`):
  - It swaps a valid refresh token for a new access token and a new refresh token (rotation). The old refresh token stops working immediately.
  - If a refresh token that has already been rotated is used again, all of that user's refresh tokens are revoked and they must log in again.
- **Logout** (`POST /api/auth/logout`): revokes the current refresh token and clears the cookie.
- **Frontend behaviour**:
  - On page load, and whenever a request returns 401, the frontend tries one silent refresh.
  - If the refresh fails, the user goes to the login page with a short "Your session has ended, please sign in again" message.

## Hypotheses

- H1: Doing the seat check and the decrement as one conditional step is enough to prevent overbooking, and a test with simultaneous requests can show it reliably against the real database.
- H2: Freezing seats on the edit form (changes only through "Add seats") removes the whole class of "seats below what's booked" bugs without hurting the admin experience.
- H3: Deleting an event by hiding it and auto-cancelling its bookings keeps users' booking history intact, which is better than refusing the delete or erasing data.
- H4: One consistent error shape with field-level messages lets the frontend place every API error on the right form field without special cases.
- H5: Vertical slices, built through the API and then the screen, still produce a clear backend Red-Green-Refactor history while keeping the app usable end to end after every phase.
- H6: The refresh-token flow (rotation plus revocation) fits within the kata's scope without crowding out the core booking rules.

## Out of Scope

- Payments, checkout or invoices. A booking is confirmed immediately and "price" is informational.
- Seat maps or reserved seating. Seats are a simple count.
- More than one admin, admin self-registration, or promoting users to admin.
- Email notifications (booking confirmation, event cancelled or changed).
- Password reset, email verification, social login.
- Editing a booking's ticket count. Users cancel and book again instead.
- Reducing seats. Seats only increase, via "Add seats".
- Restoring a deleted event.
- Waitlists, refunds or partial cancellations.
- Free-text or custom categories.

## Milestone Map

Every phase is a vertical slice: API, rules and screen, built test-first with separate red, green and refactor commits, and AI co-authorship trailers on AI-assisted commits.

### Phase 1: Walking skeleton (sign in and see upcoming events)
- Register (normal users only) and log in, with the access-token and refresh-token flow, refresh and logout.
- A seed script creates the single admin from environment settings.
- A protected list of upcoming events: events that haven't started, soonest first.
- Frontend: auth screens (split layout), app shell with header, nav, theme toggle and session handling, and the events dashboard with ticket-stub cards (read-only), plus loading, empty and error states.
- A persistent database, and a README skeleton with local setup for the backend and frontend.

### Phase 2: Admin event management
- Create, edit and delete events, and add seats, all admin-only (403 for others).
- All event validation, including the event-code format, case-insensitive uniqueness on create and edit, future dates, fixed categories and the price rules.
- Editing an event that has started is rejected. The edit form doesn't touch seats.
- Deleting hides the event and auto-cancels its confirmed bookings, labelled "Event cancelled". This becomes testable once Phase 3 exists, so the rule is finished in Phase 3.
- Frontend: admin events table or cards (past events labelled), the event form in three sections, the add-seats dialog and the delete confirmation.

### Phase 3: Booking
- Book tickets with full validation (whole number, at least 1, no more than the seats available, event not started).
- The price is locked in at booking time, and the total is calculated.
- Protection against the race for the last seats, with a test using simultaneous requests.
- Frontend: ticket stepper with a live total, all Book button states (Book, Booking..., Sold out, Event started), the success "tear" animation and toast, and inline API errors.

### Phase 4: My Bookings and cancellation
- `GET /api/bookings/me` lists the user's bookings, including cancelled and "Event cancelled" ones.
- Cancellation: only the user who booked, only before the event starts, never twice (including simultaneous requests), and the tickets go back to the seats available.
- Frontend: My Bookings page, status badges, the cancel confirmation dialog, and the reason shown when a booking can't be cancelled.

### Phase 5: Search and filters
- `GET /api/events/search` takes a name or venue text, several categories, a date range and a price range.
- All filters combine with AND, and both ends of each range are included. Upcoming events only, soonest first.
- Frontend: search box, filter sidebar and drawer, active-filter chips, "Filters (n)" count, and the empty state with "Clear filters".

### Phase 6: Documentation, test report and deployment
- README:
  - a project explanation and local setup for the backend and frontend
  - screenshots in both themes and at mobile and desktop sizes
  - the mandatory "My AI Usage" section (tools, how they were used, reflection)
  - a test report with coverage
- `prompts/` folder with the raw AI chat exports.
- Live deployment as best effort. If it isn't done, the README says so.

## Module Structure

Code is grouped by feature. Dependencies point inward: feature modules depend on `shared/`, and nothing depends on the frontend.

**backend/**
- `shared/`: owns the error shape (domain errors mapped to `{ error: { code, message, fields } }` and status codes), validation helpers, and the clock (a "now" source tests can control). Depends on: nothing.
- `auth/`:
  - Owns User, role (user or admin), passwords, access tokens, refresh tokens (rotation and revocation), the "must be logged in" and "must be admin" checks, and the admin seed script.
  - Depends on: `shared/`.
- `events/`:
  - Owns Event, EventCode (format and uppercase normalisation), Category, event validation, the upcoming-only listing, search filters, add seats and deleting events.
  - Depends on: `shared/`, `auth/` (the admin check).
  - When an event is deleted, its bookings are cancelled by calling into `bookings/` through a narrow function, so the rule stays owned by bookings.
- `bookings/`:
  - Owns Booking, the booking status (confirmed or cancelled, with the "Event cancelled" reason), the booking rules, the atomic seat reservation, cancellation, and "my bookings".
  - Depends on: `shared/`, `auth/`, `events/`.

**frontend/**
- `theme/`: owns the design tokens, the light and dark theme and the theme toggle. Depends on: nothing.
- `ui/`:
  - Owns shared components: the ticket-stub card, ticket stepper, buttons, status badges, category chips, dialogs, drawer, form fields, alerts and skeletons.
  - Depends on: `theme/`.
- `features/auth/`:
  - Owns the login and register screens and the session (access token in memory, silent refresh, logout, redirect when a session expires).
  - Depends on: `ui/`.
- `features/events/`:
  - Owns the events dashboard, search and filters, and the event card's booking controls.
  - Depends on: `ui/`, `features/auth/`.
- `features/bookings/`:
  - Owns the My Bookings page and the cancellation flow.
  - Depends on: `ui/`, `features/auth/`.
- `features/admin/`:
  - Owns the events management list, the event form, the add-seats dialog and the delete confirmation.
  - Depends on: `ui/`, `features/auth/`.

The repo root also has `README.md` and `prompts/`.

## Open Questions

Session defaults chosen for the developer to review (Q13):
- Access token lifetime is 15 minutes, and refresh token lifetime is 7 days. Are these acceptable?
- The refresh token is in an httpOnly, SameSite=Strict cookie. If the frontend and backend are deployed on different domains (e.g. Vercel and a separate API host), the cookie needs SameSite=None with Secure and CORS credentials, or the API must sit behind the same domain. Decide during the architecture step.
- Reusing a rotated refresh token revokes all of that user's sessions. Is that acceptable, or should only the one token chain be revoked?
- Register logs the user in immediately. Is that acceptable, or should it send them to the login page?

Smaller rules assumed during writing:
- Deleting an event that has already started: hide it, but leave its bookings as they are rather than marking them "Event cancelled". Confirm.
- Adding seats to an event that has already started: assumed rejected (409). Confirm.
- Password rules: assumed a minimum of 8 characters, with the email address as the login name, unique and not case-sensitive. Confirm.

## Revised Assessment
Size: EPIC
Greenfield: yes

[x] Reviewed
