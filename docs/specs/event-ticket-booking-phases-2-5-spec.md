# Spec: Event Ticket Booking System, Phases 2–5 (fast-track)

Written from the developer-approved discovery doc (`event-ticket-booking-discovery.md`) with no extra interview. The developer chose a fast plan to meet a same-day deadline:
- backend first, strictly test-first, one red/green commit pair per acceptance criterion
- then the frontend screens with leaner tests

Everything here follows the decisions in discovery. Where discovery listed an assumption, it is adopted as written below.

## Shared rules (all endpoints)
- Every endpoint below requires a valid access token (missing or expired → 401 `SESSION_EXPIRED`).
- Admin-only endpoints return 403 `FORBIDDEN` for non-admins.
- Unknown ids return 404 `NOT_FOUND`.
- Errors use the standard shape: `{ error: { code, message, fields? } }`.
- Money: stored as `price_minor` (paise). The API takes and returns `price` in rupees, at most 2 decimals.
- Event JSON: `{ id, code, name, venue, category, startsAt, price, seatsAvailable }`. Admin listings add `isPast` (boolean).
- All "now" comparisons use the injected Clock.

---

## Backend

### Slice B1: Admin creates events (`POST /api/events`)
- [x] An admin can create an event with code, name, venue, category, startsAt, price and seatsAvailable. The response is 201 with the event.
- [x] A non-admin gets 403 `FORBIDDEN`, and no event is created.
- [x] Validation (400 `VALIDATION_FAILED` with `fields`):
  - the code is 3–20 letters, digits or hyphens
  - name and venue are required and not blank
  - category is one of concert, conference, sports or theatre
  - price is 0 or more with at most 2 decimals
  - seatsAvailable is a whole number, 0 or more
  - startsAt is a valid date-time strictly in the future
- [x] The code is stored in uppercase. Creating `rock-2026` when `ROCK-2026` exists is rejected with 409 `EVENT_CODE_TAKEN`, and `fields.code` is set.

### Slice B2: Admin edits events (`PUT /api/events/:id`)
- [x] An admin can change code, name, venue, category, startsAt and price; the response is 200 with the updated event. Validation is the same as create, except seatsAvailable is not accepted: if it is sent, it is ignored and seats stay unchanged.
- [x] Changing the code to one used by another event (in any letter case) → 409 `EVENT_CODE_TAKEN`. Keeping the event's own code is allowed.
- [x] startsAt can only be set to the future (400 otherwise). An event that has already started can't be edited (409 `EVENT_STARTED`).
- [x] Non-admin → 403. Unknown id → 404.
- [ ] A price change does not alter existing bookings' totals (tested once bookings exist, in Slice B5).

### Slice B3: Admin adds seats (`POST /api/events/:id/add-seats`, body `{ "seats": 50 }`)
- [ ] seatsAvailable increases by `seats`; the response is 200 with the event.
- [ ] `seats` must be a whole number of at least 1 (400 `VALIDATION_FAILED` otherwise), and seats stay unchanged on error.
- [ ] Adding seats to an event that has started → 409 `EVENT_STARTED`. Non-admin → 403. Unknown or deleted id → 404.

### Slice B4: Admin deletes events (`DELETE /api/events/:id`) and admin listing
- [ ] Delete is a soft delete (`deleted_at`), and the response is 204. A deleted event disappears from `GET /api/events` and from search, and can't be edited, booked or have seats added (404).
- [ ] Non-admin → 403. Unknown or already-deleted id → 404.
- [ ] `GET /api/admin/events` (admin only) lists all non-deleted events, past ones included, with `isPast`, soonest first.
- [ ] Deleting cancels the event's confirmed bookings with reason "Event cancelled", and their seats are not returned. This is implemented through the injected `onEventDeleted(eventId, tx)` callback, so `events/` never imports `bookings/`. Finished in Slice B5 once bookings exist. Deleting an event that has already started hides it but leaves its bookings unchanged.

### Slice B5: Booking (`POST /api/events/:id/book`, body `{ "tickets": 2 }`)
- [ ] A user books N tickets: the response is 201 with `{ id, eventId, tickets, totalPrice, bookedAt, status: "confirmed" }`, and seatsAvailable drops by N. totalPrice = the price at booking time × tickets (integer paise maths; returned in rupees).
- [ ] tickets must be a whole number ≥ 1 (400 `VALIDATION_FAILED`, seats unchanged).
- [ ] More tickets than seats available → 409 `NOT_ENOUGH_SEATS`, seats unchanged.
- [ ] An event that has started → 409 `EVENT_STARTED`. A deleted or unknown event → 404.
- [ ] Race: firing N simultaneous requests for the last seats lets exactly one succeed; the rest get 409 `NOT_ENOUGH_SEATS`, and seats never go below 0. This uses one conditional `UPDATE ... WHERE seats_available >= n AND starts_at > now AND deleted_at IS NULL`, with the CHECK constraint as a safety net.
- [ ] The same user can book the same event more than once (separate bookings). An admin can book too.
- [ ] Changing the event price later leaves an existing booking's totalPrice unchanged.
- [ ] Deleting an upcoming event marks its confirmed bookings cancelled with reason "Event cancelled", without returning seats (the onEventDeleted wiring from B4).

### Slice B6: My bookings and cancellation
- [ ] `GET /api/bookings/me` returns only the caller's bookings, newest first. Each has `{ id, tickets, totalPrice, bookedAt, status, cancelReason, event: { id, code, name, venue, category, startsAt } }`, and cancelled and "Event cancelled" bookings are included.
- [ ] `POST /api/bookings/:id/cancel` by the owner, before the event starts: the status becomes cancelled, the tickets are returned to seatsAvailable, and the response is 200 with the booking.
- [ ] Someone else's booking → 403 `FORBIDDEN`. Unknown → 404. Already cancelled → 409 `ALREADY_CANCELLED`. Event started → 409 `EVENT_STARTED`. Seats are unchanged on every error.
- [ ] Two simultaneous cancels of the same booking: exactly one succeeds and the seats are returned once.

### Slice B7: Search (`GET /api/events/search`)
- [ ] Query params: `q` (part of the name OR venue, case-insensitive), `category` (repeatable; matches any), `from` and `to` (inclusive date range on startsAt; either optional), `minPrice` and `maxPrice` (inclusive, in rupees; either optional).
- [ ] All filters combine with AND. Only upcoming, non-deleted events are returned (a past `from` can't bring past events back), soonest first, ties by name.
- [ ] Invalid params (bad date, bad category, negative price, min > max) → 400 `VALIDATION_FAILED`. No params at all → the same as the upcoming list.

---

## Frontend (after the backend; leaner tests: one test per screen behaviour)

### Slice F1: Booking on the event card
- [ ] Each upcoming card has a ticket stepper (− / number / +, 44px buttons, minimum 1, maximum seatsAvailable) with a live total in ₹, and a Book button.
- [ ] Book states: "Book" → "Booking…" (disabled) → success toast "Booked N tickets" with seats updated. A sold-out event shows a disabled "Sold out", and an event that has started shows a disabled "Event started".
- [ ] API errors (e.g. `NOT_ENOUGH_SEATS`) show inline on the card.

### Slice F2: My Bookings page (`/bookings`, header nav link "My Bookings")
- [ ] Lists the bookings with event name, date, venue, tickets, total and a status badge (Confirmed / Cancelled / Event cancelled).
- [ ] Confirmed bookings for upcoming events have "Cancel", with a confirm dialog. On success the badge becomes Cancelled. Bookings that can't be cancelled show the reason instead of a button.
- [ ] Empty state: "No bookings yet", with a link to Events.

### Slice F3: Admin events management (`/admin`, nav link "Admin" for admins only; non-admins are redirected to Events)
- [ ] A table on desktop and cards on mobile, listing all events with a "Past" label.
- [ ] An "Add event" form in three sections (details, schedule, pricing & seats), with API field errors shown inline. "Edit" reuses the form without the seats field.
- [ ] An "Add seats" dialog with a whole-number input. "Delete" opens a confirm dialog warning that confirmed bookings will be cancelled.

### Slice F4: Search and filters on the Events page
- [ ] A search box (name or venue); category multi-select; date range; price range. A filter sidebar on desktop (≥1024px) and a drawer on mobile, with a "Filters (n)" count.
- [ ] Active filters show as removable chips. An empty result shows "No events match your filters" with a "Clear filters" button.
- [ ] Filters are reflected in the URL query, so reload keeps them.

## Out of scope (fast-track)
- Live deployment (optional in the brief; documented as not done if skipped).
- The "tear" success animation (a toast is enough).
- Everything listed under Out of Scope in the discovery doc.
