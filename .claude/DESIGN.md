# Design Brief: Event Ticket Booking System

Greenfield brief. Every visual choice below was picked by the developer during design discovery:

| Decision | Developer's choice |
|---|---|
| Mood | Clean & Minimal, like a modern box office |
| Palette | Sanzo Wada combination #285 "Terracotta": Burnt Sienna `#ae5224` + Light Brown Drab `#b59392` |
| Fonts | Space Grotesk for headings, IBM Plex Sans for body text |
| Shapes | Event cards shaped like ticket stubs (perforated edge, notched corners); rounded buttons |
| Theme | Light and dark, with a toggle. Every token is defined for both themes and contrast-checked in each. |

Stack: React SPA with Tailwind CSS. The assessment also requires HTML5 and CSS3.

## Design Personality

A quiet, precise box office. Mostly warm-neutral surfaces, a terracotta accent used only where the user acts, and one memorable motif: the ticket stub. Space Grotesk gives headings and numbers a slightly technical, "printed ticket" feel. IBM Plex Sans keeps forms and lists easy to read. Restraint everywhere else is what lets the stub stand out.

## Color Palette

All colours are CSS variables, switched by a `.dark` class on `<html>`. **Never hardcode hex values in components.** Use the Tailwind utilities mapped below.

Source palette (Sanzo Wada #285, digital approximations of the printed inks):
- Burnt Sienna `#ae5224` is the brand accent.
- Light Brown Drab `#b59392` is the secondary colour. It is decorative only in light mode, because it gives just 2.8:1 on white. In dark mode it passes as text.

### Core tokens

| Token | Role | Light | Dark |
|---|---|---|---|
| `--color-bg` | Page background (60%) | `#faf7f5` | `#171311` |
| `--color-surface` | Cards, panels, inputs (30%) | `#ffffff` | `#221c19` |
| `--color-surface-muted` | Sidebar, table header, stub panel | `#f3eeeb` | `#2c2420` |
| `--color-text` | Body and heading text | `#1f1a17` | `#f5efeb` |
| `--color-text-muted` | Meta text (venue, dates, helper text) | `#5f5450` | `#bfb1ab` |
| `--color-primary` | Accent (10%): primary CTA, links, active filter, focus ring | `#ae5224` | `#e07a4a` |
| `--color-primary-hover` | Hover/pressed state of the primary colour | `#8f421c` | `#ea9068` |
| `--color-on-primary` | Text or icon on a primary fill | `#ffffff` | `#171311` |
| `--color-secondary` | Light Brown Drab. Decorative: perforations, dividers, stub tint, illustrations | `#b59392` | `#b59392` |
| `--color-secondary-strong` | Secondary text use (e.g. stub labels "ADMIT", "SEAT") | `#7a5f5e` | `#b59392` |
| `--color-border` | Decorative hairlines between sections | `#e6dcd8` | `#3a302b` |
| `--color-border-strong` | Input and checkbox borders. These must reach 3:1 because they mark controls. | `#8f7472` | `#8a7471` |
| `--color-focus` | Focus ring | `#ae5224` | `#e07a4a` |

### Semantic tokens

Each has a `-bg` tint for badge and alert backgrounds. Make the tint by mixing about 12% of the colour into the surface colour, e.g. `color-mix(in srgb, var(--color-success) 12%, var(--color-surface))`.

| Token | Light | Dark | Always paired with |
|---|---|---|---|
| `--color-success` | `#2f6b3a` | `#7cc48a` | check-circle icon + label |
| `--color-warning` | `#8a5a00` | `#e8b35a` | alert-triangle icon + label |
| `--color-error` | `#b42318` | `#f2836f` | x-circle / alert-octagon icon + label |
| `--color-info` | `#2f5f8a` | `#86b4e0` | info icon + label |

Error red and Burnt Sienna are close in hue. Show errors with an icon and wording, never colour alone, and never style a destructive action as the primary CTA.

### Category tokens

Every category shows its colour **together with an icon and its name**, never colour alone.

| Category | Token | Light | Dark | Icon (lucide-react name, or equivalent SVG) |
|---|---|---|---|---|
| Concert | `--color-cat-concert` | `#9c3d54` | `#e89aac` | `Music` |
| Conference | `--color-cat-conference` | `#3d5a80` | `#9fb8dc` | `Presentation` |
| Sports | `--color-cat-sports` | `#3f6b3f` | `#9fcf9a` | `Trophy` |
| Theatre | `--color-cat-theatre` | `#6b4a8a` | `#c3a6e0` | `Drama` |
| Unknown or other | falls back to `--color-text-muted` | | | `Ticket` |

Category chip: a tinted background (12% mix with the surface), text in the category colour, a 16px icon and a text label.

### Contrast checks (WCAG AA)

These ratios are computed from relative luminance. Keep them true if you change any token.

| Pair | Light | Dark | Requirement |
|---|---|---|---|
| text on bg | 16.2:1 | 16.4:1 | 4.5 |
| text on surface | 17.2:1 | 14.9:1 | 4.5 |
| text-muted on surface | 7.3:1 | 8.1:1 | 4.5 |
| primary on surface (links) | 5.2:1 | 5.7:1 | 4.5 |
| primary on bg | 4.9:1 | 6.2:1 | 4.5 |
| on-primary on primary (button label) | 5.2:1 | 6.2:1 | 4.5 |
| on-primary on primary-hover | 7.0:1 | 7.7:1 | 4.5 |
| secondary-strong on surface | 5.8:1 | 6.1:1 | 4.5 |
| border-strong on surface (input outlines) | 4.3:1 | 3.9:1 | 3.0 (non-text) |
| semantic text on surface | 5.9 to 6.8:1 | 6.6 to 8.9:1 | 4.5 |
| category text on surface | 6.3 to 7.0:1 | 7.8 to 9.6:1 | 4.5 |
| secondary (`#b59392`) on surface | 2.8:1 (decorative only) | 6.1:1 | n/a in light mode |

Category and semantic text placed on its 12% tint stays at or above 5:1, which is still AA.

### Distribution (60-30-10)
- 60%: `bg`.
- 30%: `surface` and `surface-muted` (cards, sidebar, stub panel).
- 10%: `primary`. Use it only for the main action on each screen ("Book", "Sign in", "Save event"), the active nav item, active filters, links and focus.

Do not use primary for headings or large backgrounds, and never use a gradient.

## Theme Switching

- Start from `prefers-color-scheme`. Once the user toggles, save the choice in `localStorage` and let it override the system setting.
- Apply the `.dark` class to `<html>` in a small inline script in `index.html`, before React mounts, so the page never flashes the wrong theme.
- Toggle button:
  - Placed in the header.
  - Shows a sun or moon SVG icon.
  - Has `aria-label="Switch to dark theme"` (or "light"), and the label must reflect the current state.
  - 44x44px hit area.
- Set `color-scheme: light` or `color-scheme: dark` on `:root` so native controls (date inputs, scrollbars) match the theme.

## Tailwind Mapping

Expose the tokens as Tailwind colours so components use `bg-surface`, `text-muted`, `bg-primary`, `text-cat-concert`, and so on.

Tailwind v4, CSS-first (`src/index.css`):

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root { /* light values from the tables above */ }
.dark { /* dark values from the tables above */ }

@theme inline {
  --color-bg: var(--color-bg);
  --color-surface: var(--color-surface);
  /* ...one line per token... */
  --font-display: "Space Grotesk", ui-sans-serif, sans-serif;
  --font-sans: "IBM Plex Sans", ui-sans-serif, sans-serif;
}
```

If the project uses Tailwind v3, do the same mapping in `tailwind.config` `theme.extend.colors` with `var(--color-*)` values and `darkMode: 'class'`.

## Typography

| Role | Font | Weight | Size / line-height |
|---|---|---|---|
| Display (auth hero, page titles on desktop) | Space Grotesk | 700 | 48/52 desktop, 32/38 mobile |
| H1 page title | Space Grotesk | 700 | 32/38 |
| H2 section / event name on card | Space Grotesk | 600 | 24/30 (card: 20/26) |
| H3 / form section titles | Space Grotesk | 600 | 20/26 |
| Body | IBM Plex Sans | 400 | 16/24 |
| Small / meta (venue, date, helper text) | IBM Plex Sans | 400 | 14/20 |
| Labels, buttons | IBM Plex Sans | 500 | 14/20 to 16/24 |
| Micro (stub labels, badges) | IBM Plex Sans | 600, uppercase, `tracking-wider` | 12/16 |
| Prices, seat counts, ticket count | Space Grotesk | 600, `tabular-nums` | 20 to 32 |

- Load the fonts with `@fontsource` packages, or Google Fonts with `display=swap`. Load only these weights: Space Grotesk 500/600/700 and IBM Plex Sans 400/500/600.
- Keep body text to 45-75 characters per line (`max-w-prose`) in descriptions and README-like text.
- Format dates readably, e.g. "Sat, 14 Mar 2026 · 19:30", using `Intl.DateTimeFormat`.
- Format prices with `Intl.NumberFormat`.

## Spacing

The base unit is 4px. Use the Tailwind default scale only, with no arbitrary values like `p-[13px]`.

- Steps in use: 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 (Tailwind `1 / 2 / 3 / 4 / 6 / 8 / 12 / 16`).
- Card padding: 16 on mobile, 24 at `md` and above.
- Gap between cards in the list: 16 on mobile, 24 on desktop.
- Section spacing: 48 above a section heading, 16 below it.
- Spacing between form fields: 16. Form section groups are 32 apart.

## Layout

- **Container:** `max-w-6xl mx-auto px-4 md:px-6`.
- **Header:**
  - Wordmark in Space Grotesk.
  - Nav links: Events, My Bookings, and Admin (shown to admins only).
  - Theme toggle and user menu.
  - Below `md`, the nav collapses into a menu button that opens a sheet.
- **Events dashboard:**
  - At `lg` (1024px) and above: a 280px sticky filter sidebar on the left and the results column on the right.
  - Below `lg`: filters sit in a slide-in drawer. A "Filters" button shows the number of active filters, e.g. "Filters (3)".
  - The drawer traps focus, closes on Esc and on the backdrop, and has an "Apply" and a "Reset" button at the bottom.
  - The search box (name or venue) stays visible above the results at every breakpoint.
- **Filters:**
  - Category is a group of toggle chips, each with its icon.
  - Date range is two native date inputs (from / to).
  - Price range is two number inputs (min / max).
  - Show active filters as removable chips above the results.
- **Results layout:**
  - The list shape fits a ticket metaphor better than a three-column grid.
  - One column of horizontal stubs from `md`, and two columns from `xl` (1280px).
  - Below `md`, each stub stacks vertically.
- **Breakpoints:** test at 375 / 768 / 1024 / 1440. There must be no horizontal scroll at any width.

## Component Patterns

### Shape language
- **Buttons:** fully rounded (`rounded-full`), at least 44px tall, horizontal padding 20-24px.
- **Inputs and selects:** `rounded-lg` (8px), 44px tall, 1px `border-strong` border.
- **Ticket stubs:** 6px outer radius plus notches (see below). Panels and dialogs use `rounded-xl` (12px).
- **Shadows** (minimal):
  - Light theme: `0 1px 3px rgb(31 26 23 / 0.08)` at rest, `0 4px 12px rgb(31 26 23 / 0.10)` on hover.
  - Dark theme: no shadows. Use a 1px `border` and switch to `surface-muted` on hover.

### Event card: the ticket stub (signature component)

Structure from `md` up: a horizontal stub with a **main panel** (left) and a **stub panel** (right, about 180px wide, background `surface-muted`).

Main panel, top to bottom:
1. A category chip.
2. The event name (H2).
3. Venue, with a map-pin icon.
4. Date and time, with a calendar icon.
5. The event code in small muted monospace-like text (Plex Sans with `tabular-nums` is fine).

Stub panel, top to bottom:
1. A "FROM" or "PRICE" micro label, then the price in Space Grotesk.
2. Seats left.
3. The ticket stepper.
4. The "Book" button.

Visual details:
- **Perforation:** a 2px **dashed** vertical line in `--color-secondary` between the panels. On mobile it becomes a horizontal line and the stub panel sits under the main panel.
- **Notches:** semicircle cut-outs, radius 10px, at both ends of the perforation line. Make them with a CSS `mask`, e.g. `radial-gradient(circle 10px at <perforation-x> 0, transparent 98%, #000)` combined with the bottom notch. This shows the page background through the card in both themes, so don't paint fake circles. Put the mask on the card wrapper, never on focusable children, so focus rings are not clipped.
- **Semantics:** the card is an `<article>` with `aria-labelledby` pointing to the event name. The perforation and notches are decorative.

### Ticket count stepper
- Layout: a `−` button, a number input, then a `+` button. **Each button is 44x44px**, and the input is at least 64px wide and center-aligned.
- Accessible names: `aria-label="Decrease tickets"` and `aria-label="Increase tickets"`.
- The input uses `inputmode="numeric"`, `min=1`, and `max` equal to seats available. Its label is "Tickets", visually hidden but present.
- Disable `−` at 1 and `+` at the seat limit. Typing an invalid value shows an inline error (icon + text) and disables "Book".
- Show the live total, "Total: <price × count>", in an `aria-live="polite"` region.

### Book button states
| State | Appearance | Label |
|---|---|---|
| Available | primary pill | "Book" |
| Submitting | primary, spinner icon, `aria-busy` | "Booking…" |
| Sold out | disabled (`surface-muted` background, muted text, `cursor-not-allowed`); stepper hidden | "Sold out" |
| Started / past | disabled, same style | "Event started" |

A disabled button **must say why** in its label. Never show a greyed-out "Book" with no explanation.

### Status badges
Each badge is a pill with a tinted background, a 14-16px icon and an uppercase micro label. Colour is never the only signal.

| Status | Colour | Icon | Label |
|---|---|---|---|
| Confirmed | success | check-circle | "Confirmed" |
| Cancelled | text-muted on surface-muted | x-circle | "Cancelled" |
| Sold out | error | ban | "Sold out" |
| Started / past | text-muted | clock | "Started" |
| Seats left (available) | info | armchair / ticket | "<n> seats left" |

### My Bookings
- A list of compact stubs. The main panel shows the event name, date, venue and category chip. The stub panel shows tickets × price, the total paid, the booking date and the status badge.
- "Cancel booking" is a secondary-destructive button: an outline pill with an `error` border and text. Show it only when the booking is confirmed and the event has not started. Otherwise give the reason in muted text, e.g. "Event has started".
- Cancelling opens a confirm dialog that names the event and the ticket count. It has "Keep booking" and "Cancel booking" buttons, and focus starts on "Keep booking".
- A cancelled booking stays visible with the Cancelled badge, and its content is shown at reduced emphasis (muted text, not reduced opacity on text).

### Forms (auth and admin)
- Each field has a visible label above it. Placeholders are never used as labels.
- Helper text sits below the field in muted text. Errors are shown inline below the field in the error colour with an icon, linked through `aria-describedby`, and `aria-invalid` is set on the field.
- API errors such as "Event code already exists" or "Not enough seats" are placed on the field they relate to when possible. Otherwise they go in an alert banner at the top of the form (`role="alert"`).
- **Auth screens:**
  - From `lg` up, a split layout. The left side is a brand panel in `surface-muted` with a large Space Grotesk headline and a decorative oversized ticket-stub outline in `--color-secondary`. The right side is the form card.
  - On mobile there is a single column, with only the wordmark above the form.
  - Password fields have a show/hide toggle (44px, with an `aria-label`).
- **Admin event form** (progressive disclosure): fields are grouped into three titled sections, "Basics" (code, name, category), "When & where" (venue, date and time) and "Pricing & seats" (price, seats). The Save and Cancel buttons are always visible: sticky at the bottom on mobile, and at the end of the form on desktop.

### Admin screens
- **Events management list:**
  - At `lg` and above, a table with these columns: code, name, category chip, date, price, seats, actions.
  - Below `lg`, each row becomes a stacked card.
  - The row actions are Edit, Add seats and Delete. Each is an icon button with a visible text label on desktop and an `aria-label` everywhere.
- **Add seats:** a small dialog with a number input (whole number ≥ 1), the current seat count shown, and a preview of the new total.
- **Delete:** a confirm dialog that names the event and its code. The destructive button is the error colour with an icon and the label "Delete event".
- Admin pages show a subtle "Admin" badge in the page header so the role is obvious.

### Empty, loading and error states
- **Loading:** skeleton stubs with the same shape (notches included) in `surface-muted`, with a gentle pulse that is turned off under reduced motion.
- **Empty results:** a ticket icon, then "No events match these filters", then a "Clear filters" button.
- **Empty bookings:** "No bookings yet", then a "Browse events" button.
- **Network or API error:** an alert with an icon, a message and a "Try again" button.

### Icons
- Use one SVG icon set throughout (lucide-react is suggested): 20px default, 16px in chips and badges, 1.5-2px stroke, `currentColor`.
- Do not use emoji as UI. Decorative icons get `aria-hidden="true"`, and icon-only buttons get an `aria-label`.

## Motion

- **UI feedback:** 150-200ms `ease-out` for colour, background, border and shadow transitions.
- **The one high-impact moment:** the first load of the event list reveals stubs with a fade and an 8px rise, staggered 40ms apart, for the first 8 cards only.
- **Booking success:** the stub panel briefly "tears", a 250ms slide of 4px and back with a perforation highlight, then a success toast appears (icon + text, `role="status"`).
- **Drawer and dialogs:** 200ms slide or fade.
- **Reduced motion:** wrap all of the above in `motion-safe:`, or disable it with `@media (prefers-reduced-motion: reduce)`. Under reduced motion only instant state changes remain.

## Accessibility Constraints

- AA contrast in **both** themes, using the values in the contrast table.
- Focus ring on every interactive element: `outline: 2px solid var(--color-focus); outline-offset: 2px`, through `focus-visible`. Never remove an outline without a replacement.
- Touch targets of at least 44x44px. This covers stepper buttons, icon buttons, chips, the theme toggle and dialog close buttons.
- Landmarks: `header`, `nav`, `main`, `aside` (the filter sidebar), `footer`. Each page has exactly one `h1`.
- Add a "Skip to content" link.
- Dialogs and drawers: `role="dialog"`, `aria-modal`, a labelled title, a focus trap, Esc to close, and focus returned to the element that opened them.
- Every interactive element works by keyboard. Category filter chips are buttons with `aria-pressed`.
- Status, category, validation and availability always pair colour with an icon and a text label.
- `cursor-pointer` on clickable non-link elements, and `cursor-not-allowed` on disabled ones.

## Anti-Generic Guardrails (project-specific)

- Event cards are ticket stubs, not generic rounded cards in a three-column grid.
- No purple or blue gradients and no hero-with-CTA template. The dashboard opens straight onto search and results.
- Terracotta is the only accent. Category colours appear only in their chips.
- Do not use Inter or Roboto, and do not fall back to system fonts except as the CSS font-stack fallback.

[x] Reviewed
