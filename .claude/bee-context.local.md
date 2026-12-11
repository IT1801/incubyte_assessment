# Bee Context — Event Ticket Booking System (Incubyte TDD Kata)

Greenfield: the repository is empty. Source requirements: the Incubyte assessment PDF, "Event Ticket Booking System Incubyte Assessment.pdf" (full requirements transcribed below).

## Developer Decisions (inline clarification)
- **Workflow**: Use /bee:sdd for discovery, spec and architecture ONLY. Build every slice TEST-FIRST (Bee ping-pong TDD: one failing test → minimum code → refactor), with separate git commits for red, green and refactor. The assessment grades a visible Red-Green-Refactor commit history, especially for backend logic.
- **Admins**: Every registered user is a normal user. One admin account is created by a seed script, with credentials from .env. Registration never grants admin.

## Requirements (from the assessment)

### Backend API (RESTful)
- Stack: one of Node.js/TypeScript (Express or NestJS), Python (Django or FastAPI), or Ruby on Rails.
- Database: a real persistent database (PostgreSQL, MongoDB, SQLite...). In-memory is NOT sufficient.
- Auth: register + login; token-based auth (JWT) securing endpoints.
- Endpoints:
  - Auth: POST /api/auth/register, POST /api/auth/login
  - Events (protected): POST /api/events (admin), GET /api/events (list upcoming), GET /api/events/search (by name, venue, category, date range, price range), PUT /api/events/:id (admin), DELETE /api/events/:id (admin)
  - Bookings (protected): POST /api/events/:id/book body {"tickets": 2} (seats available decrease by that amount); POST /api/events/:id/add-seats body {"seats": 50} (admin); GET /api/bookings/me; POST /api/bookings/:id/cancel (only the user who made it)
- Event fields: unique ID, event code, name, venue, category (e.g. concert, conference, sports, theatre), date and time, ticket price, seats available.

### Business rules
- Unique event code: no two events share a code; adding OR updating with an existing code is rejected with a clear error.
- Ticket count: whole number >= 1 and <= seats available. Invalid requests are rejected with a clear error and seats available do not change.
- No past events: an event whose date/time has passed cannot be booked.
- Booking record: stores user, event, number of tickets, total price (ticket price AT TIME OF BOOKING × tickets), booking date/time, status (confirmed | cancelled).
- Cancellation: only the booking's user, only before the event starts; marks the booking cancelled and returns its tickets to seats available; cannot be cancelled twice.

### Frontend (SPA)
- Must use HTML5, CSS3, Tailwind, React.
- Register and login forms; dashboard/homepage listing upcoming events; search and filter events.
- "Book" button per event letting the user choose a ticket count; disabled if sold out or already started.
- "My Bookings" page with a "Cancel" button on bookings that can still be cancelled.
- Admin UI: add, update and delete events; add seats.
- Visually appealing, responsive, great UX (creativity is graded).

### Process
- TDD: tests before implementation; clear Red-Green-Refactor in the commit history; high, meaningful coverage.
- Clean code: SOLID, readable, well-named, meaningful comments.
- Git: frequent, descriptive commits narrating the journey.
- AI co-authorship: every AI-assisted commit ends with two blank lines, then a "Co-authored-by:" trailer.
- README: project explanation, local setup for backend AND frontend, screenshots, a mandatory "My AI Usage" section (tools, how used, reflection), and a test report.
- prompts/ folder at the repo root: raw, unedited AI chat exports for every session.
- Optional: live deployment (Vercel, Netlify, Heroku, AWS).
- Fresh repository; first commit dated after receiving the assessment; no reuse from other katas; no plagiarism.
