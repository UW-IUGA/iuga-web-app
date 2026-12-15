# IUGA Website — Frontend

**Tech stack:** React 18, Vite, Vitest, React Router v6, SCSS, Azure MSAL

---

## Entry Points

| File | Role |
|---|---|
| `index.html` | HTML shell — font loading, meta tags, `<div id="root">` |
| `src/index.jsx` | React bootstrap — MSAL provider, auth context, browser router |
| `src/App.jsx` | Layout wrapper — navbar, toast notifications, route definitions |
| `src/authConfig.js` | MSAL client ID, tenant authority, redirect URI |
| `src/adminSections.js` | The officer admin sections, their pages and permissions, and the admin path helpers |

---

## Directory Layout

```
frontend/src/
├── assets/
│   ├── data/          ← Static JS data files (teams, candidates, resources, etc.)
│   ├── mock-data/     ← Mock API responses for development mode
│   ├── gallery/       ← Event gallery images
│   └── icons/         ← SVG icons (career, social, academic)
├── components/        ← Reusable UI components
│   ├── Button.jsx
│   ├── CharacterCard.jsx
│   ├── ContourCover.jsx       ← Contour lines in the category colour for an event with no photo
│   ├── Dropdown.jsx
│   ├── ElectionFAQCard.jsx
│   ├── EmailContactDialog.jsx ← Mail-provider compose dialog for committee and shop contact
│   ├── eventsCalendar/        ← The events calendar's views and controls, event RSVP, and previous events (see EVENTS.md)
│   ├── EventCategoryPills.jsx ← Category labels on homepage event rows
│   ├── EventThumbnail.jsx     ← Event photo or contour cover on homepage event rows
│   ├── GradientLine.jsx
│   ├── PastEventCard.jsx      ← Past event recap with a cover photo and thumbnails
│   ├── PhotoLightbox.jsx      ← Full-size photo viewer for a set of photos
│   ├── ResourceCard.jsx
│   ├── RolePage.jsx
│   ├── AdminBar.jsx           ← Officer admin bar: IUGA Admin brand, a link to each admin page, back to site, sign out
│   ├── FinalsPromoBar.jsx ← One-line bar under the navigation while the finals sale is open
│   ├── HomeShopPromo.jsx  ← Home page feature for the finals care bags while the sale is open
│   └── ShopMaintenanceBanner.jsx ← Site-wide maintenance countdown for students with items in their cart
├── context/
│   └── AuthContext.jsx   ← Authentication state (React Context)
├── hooks/
│   ├── useAuth.jsx       ← MSAL token acquisition + backend handshake
│   ├── useCalendarView.js ← The events calendar's view and date, kept in the URL
│   ├── useEventList.js   ← The events calendar's event list and loading state
│   ├── useSwipeStep.js, useZoomOverlay.js, useMediaQuery.js, useNow.js ← Calendar swipe, year overlay, media query, clock
│   ├── usePopover.js     ← Closes a popover on an outside press or Escape
│   └── useModalDialog.js ← Opens and closes a native <dialog> from an isOpen flag
├── layouts/
│   ├── Navbar.jsx        ← Shared top navigation and temporary mobile menu
│   └── Footer.jsx
├── utils/calendar/       ← Events calendar date maths, grids, popover placement, swipe rules
├── pages/
│   ├── Home.jsx          ← Homepage hero, upcoming events, support destinations, and community links
│   ├── Events.jsx        ← Events calendar: year, month, week, and day views
│   ├── Resources.jsx     ← Resource links list
│   ├── About.jsx         ← Team member cards by year
│   ├── GetInvolved.jsx   ← Committee leaders, committees, and the Creative application status
│   ├── Elections.jsx     ← Candidate profiles for current election
│   └── ElectionsFAQ.jsx  ← FAQ accordion about elections
└── stylesheets/
    ├── main.scss          ← Stylesheet entry point using Sass modules (7-1 architecture)
    ├── abstracts/         ← Variables, mixins, functions, media queries
    ├── vendors/           ← Vendored third-party styles (include-media, toastify)
    ├── base/              ← Reset, typography, colors, shared element rules, misc
    ├── layout/            ← Container, split responsive navigation, footer, form
    ├── components/        ← Component-specific styles
    └── pages/             ← Page-specific styles (e.g., _getInvolved.scss for page and member-card styles)
```

### Stylesheet conventions

The stylesheet stack establishes shared tokens and checks so later changes are
easier to review. The token definitions in
`frontend/src/stylesheets/abstracts/_variables.scss` are the source of truth.

#### Spacing

Use the existing `$space-N` tokens for padding, margin, and gap when their values
match the intended spacing. `N` counts 4px steps, not pixels: `$space-3` is 12px
and `$space-6` is 24px. For example:

```scss
@use "../abstracts" as *;

.exampleCard {
    padding: $space-3 $space-6;
    gap: $space-4;
}
```

These names give components a shared spacing vocabulary. They trade immediately
readable pixel values for reusable, centrally defined values. The scale migration
preserves existing dimensions; it is not a redesign. Off-scale values such as
10px, negative spacing, and values above the current scale remain explicit rather
than being rounded. Not every step has a token; use the definitions that exist.
Keep role-specific tokens such as `$page-margin` when they express layout intent.
Changing a shared token affects every consumer, so review those uses before
changing its value.

#### Modules, breakpoints, and ownership

- Load shared tokens, mixins, and the configured breakpoint helper with
  `@use "../abstracts" as *;` from a component, page, base, or layout partial.
  Use `@use`, not deprecated `@import`. `main.scss` loads the stylesheet modules.
- Write width breakpoints with the `media` mixin, for example
  `@include media("<tablet")` or `@include media("<=900px")`. Named breakpoints
  live in `$breakpoints`; custom widths remain valid when a layout needs them.
  Preserve inclusive (`<=`, `>=`) versus exclusive (`<`, `>`) boundaries.
- Reuse named color and typography tokens when they represent the intended
  role. Distinct roles should not be merged merely because their values match.
- Admin pages intentionally use a separate neutral palette, in light and dark, and the system font.
  Their shared tokens and focus mixin live in `abstracts/_admin.scss`, loaded
  explicitly by the admin bar, Orders, and Pickup modules rather than inherited
  from another page's import order.
- The events calendar keeps its own dark and light palettes in
  `abstracts/_eventsCalendar.scss`, and scopes every rule inside an
  `.eventsCalendar` root (see [EVENTS.md](./EVENTS.md)).
- Put rules targeting all elements of a kind in `base/_elements.scss`;
  component-specific rules belong with their component.

#### Formatting and linting

Run these commands from `frontend/`:

```sh
npm run format:styles
npm run check:styles
npm run lint:styles
```

Prettier formats SCSS with four-space indentation, a 120-column target, and
double quotes. `format:styles` rewrites files; `check:styles` checks without
rewriting. Stylelint checks stylesheet rules, including use of Sass modules,
the width-breakpoint helper, and avoidance of `!important` and named CSS colors.
Both tools exclude vendored stylesheets. They do not enforce every token choice.

Stylelint reports class naming, descending specificity, and duplicate selectors
as warnings; a successful exit does not mean there are no warnings. Its class
naming convention is camelCase BEM (`block__element--modifier`). Inspect warnings
when changing affected rules rather than renaming unrelated classes.
These scripts are local checks, not a claim that CI runs them. Use the frontend
tests and build as well when changing stylesheet behavior.

### Shared navigation

`layouts/Navbar.jsx` is rendered once by `App.jsx` and uses the same navigation
markup at every breakpoint. Its presentation is split across these partials:

- `_navigation-base.scss` — Campus utility line, shared links, and account menu
- `_navigation-mobile.scss` — hamburger button and dropdown panel below the
  sm-desktop breakpoint
- `_navigation-desktop.scss` — compact laptop link spacing

The header holds the logo on the left and one centered group of page links:
Home, Events, Merch, Resources, Get Involved, and About. The account
control sits to the right of the group. On smaller desktops the link spacing
tightens to keep the navigation on one line; below the sm-desktop breakpoint
the links collapse into a hamburger panel. Only one dropdown is open at a time,
and Escape closes it and the mobile panel. Signed-in students see their name
and a text Sign out action in the account menu,
without an avatar or role badge. The mobile menu closes after navigation. The shop cart mounts in
the header on both layouts.

Officers also see an **Admin** link before the account control. It goes to
`/admin` and is hidden unless the user holds at least one admin permission.
Admin sections live in `ADMIN_SECTIONS` in `frontend/src/adminSections.js`, the one
list the navbar, the admin bar, and the routes all read. Shop (`shop.purchases.review`)
opens on Pickup (`/admin/shop/pickup`), with Orders (`/admin/shop/orders`) for payment review
and Insights (`/admin/shop/insights`) for how sales line up with social posts, and Schedule
(`/admin/shop/schedule`) for where and when buyers pick up orders. Recruitment
(`recruitment.manage`) contains Campaigns (`/admin/recruitment/campaigns`), where officers open and close each
committee's application form and set its closing time.
Pickup shows units left by item and size. **Total sold** also includes units already picked up.
Both tallies count only paid orders and ignore the ready list's display limit.
The Unconfirmed count links to Orders; **Order details** on a pickup card opens the
existing Orders drawer via `/admin/shop/orders?order=<purchaseId>`. Members
(`users.roles.manage`) contains Roles (`/admin/members/roles`), where role
managers browse members A to Z, 25 to a page with Previous and Next (`GET /api/v1/roles/users?search=&page=`),
narrow the list by typing a name or email (it searches after a short pause), assign existing roles through a term end date (Pacific time),
and remove assignments. To add a section or page, add its entry to that
list (with its permission) and add the page component to `ADMIN_PAGES` in
`App.jsx`; the server's list of admin paths in `backend/http/spaRoutes.js` needs
the new path too. `AuthContext` loads the user's permissions once per sign-in from
`GET /api/v1/user/permissions` and exposes `can(permission)`; the account type
(`uType`) plays no part. Hiding a link is a convenience, not the security
boundary: each page's API checks the permission on every request. Officer pages
under `/admin` (`isAdminPath` in `adminSections.js`) render without the site
navbar, shop notice, and footer. Each shows the admin bar (`components/AdminBar.jsx`):
"IUGA Admin" linking to `/admin`, a centered link to each admin page the officer
may use (the open page underlined and marked `aria-current="page"`), "Back to
site", and Sign out. `/admin` and unknown `/admin/...` addresses open the
first admin page the user can access, preferring Orders when available.

**Archived, not deleted:** the Elections and Election FAQ pages are still routed
at `/elections` and `/electionfaq`, but the navigation intentionally does not
link to them. The About dropdown that used to surface them was removed, and Get
Involved remains a separate top-level link. The pages are
unreachable from the UI on purpose — reach them by URL. If a future release
re-exposes them, restore the nav entry rather than assuming the pages are gone.

Student Voice is also archived from public promotion: neither the navbar
(including its mobile menu) nor the homepage links to it. Its code and
UW-sign-in-protected `/student-voice` route remain intact while IUGA decides
how to approach student voice and advocacy. See [STUDENT_VOICE.md](./STUDENT_VOICE.md)
for the archive decision and reactivation guidance.

Use the shared variables in `stylesheets/abstracts/_variables.scss` for layout
tokens such as `$radius-pill`, `$radius-card`, and `$pill-height`. Avoid hard-coded
navigation radii or dimensions in page styles.

### Shared layout shell

`layout/_container.scss` owns the app shell geometry. The sticky top navbar
remains in document flow and `.baseContainer` centers in the full viewport.
The footer centers on the same axis as page content.

The column cap — 1200px, or 1000px between the sm-desktop and desktop
breakpoints — is intentional. Pages cap their own inner content well inside it,
so a wider column would only stretch text past a comfortable reading measure.
Wide screens get balanced gutters, not a wider column.

---

## Routing

Defined in `src/App.jsx`:

| Path | Page Component | Data Source |
|---|---|---|
| `/` | `HomePage` | Mock data or `GET /api/v1/events/`, loaded by the `HomeEvents` section; `GET /api/v1/shop/catalog` for the `HomeShopPromo` feature |
| `/events` | `EventsPage` | Mock data or `GET /api/v1/events`; an event's details use `GET /api/v1/events/id/{eId}`, its RSVP posts to `POST /api/v1/events/rsvp`, and officers also call `/api/v1/event-requests`. See [EVENTS.md](./EVENTS.md) |
| `/resources` | `ResourcesPage` | Static data from `assets/data/ResourcesData.js` |
| `/student-voice` | `StudentVoicePage` | Archived from navigation and homepage; direct URL still requires UW sign-in. Existing forms come from `assets/data/StudentVoiceData.js`. See [STUDENT_VOICE.md](./STUDENT_VOICE.md). |
| `/shop` | `ShopPage` | Static data from `assets/data/ShopData.js` and `GET /api/v1/shop/catalog` plus authenticated `POST /api/v1/shop/checkout`. If the catalog cannot load (for example on a Netlify preview with no backend), the static products show as a read-only preview: image, name, and material, with "Price unavailable" in place of the price, no size choices, a disabled Add to cart, and a notice with Try again. Opening the shop from a tracked link (`/shop?from=<code>`) remembers the code for the browser tab, and checkout sends it with the order. |
| `/shop/checkout/:holdId` | `ShopCheckoutPage` | Authenticated `GET` and `DELETE` `/api/v1/shop/holds/:holdId`, `PATCH` `/api/v1/shop/holds/:holdId/lines`, and `POST` `/api/v1/shop/holds/:holdId/confirm`. Shows the Venmo QR code (`assets/shop/venmo-qr.webp`) beside the exact amount due and the IUGA-UW handle, each line, the total, a countdown, and the required Venmo username and phone number entries. The Venmo username is prefilled from the student's earlier purchase; entering a different one blocks Confirm and offers a prefilled email to `iuga@uw.edu`. An optional "How did you hear about this sale?" select sits before the confirm button; its answer and any tracked-link code go with the confirmation. The order summary and the pickup card from `GET /api/v1/shop/pickup` sit beside the steps. A confirmed order shows a confirmation with the order reference officers see (`…` and the id's last four characters), its status (received, payment checked, picked up), next steps, pickup details, and the summary; reopening the link shows it again. |
| `/admin` | redirect | Opens the first permitted admin page: Pickup for shop reviewers or Roles for role managers without shop access. Unknown `/admin/...` addresses use the same fallback. |
| `/admin/shop/orders` | `ShopOrdersPage` | Officer order review for the Director of Finance and other board members, reached from the navbar's Admin link. A payments dashboard outside the public theme: its own admin bar (with centered Orders and Pickup links) instead of the site navbar and footer, an overview of three cards: Unconfirmed (money still owed on orders no officer has confirmed, with the order count and any partial amount received), Confirmed (money received on Paid orders), and Follow-up (open follow-ups on any order, noting how many students say they already paid); the Unconfirmed and Follow-up cards open their tabs, and filter tabs with counts (Unconfirmed, Balance remaining, Follow-up, Ready for pickup, Picked up, Dropped, Refunded, All; Ready for pickup and Picked up split Paid orders by the pickup mark, so handed-over orders leave the working list but stay in search and All; the Follow-up count is highlighted while any order waits on an officer) plus search that updates as the officer types. The current orders stay on screen while the next filter or search loads; a request it replaces is cancelled, and first pages seen moments ago show at once until any change is saved. Each row leads with the amount and payment status (Unconfirmed, Paid, Dropped, Refunded; Unconfirmed is the stored `pending` status: the student may have paid, but no officer has found the payment), then how much was recorded as received ("Not recorded" until someone enters it, or "$40.00 of $64.00 received" with a progress bar and what is left), any open follow-up (highlighted when the student says they already paid), Venmo, customer, items by product without sizes, and date. Mark paid and a "···" menu appear on row hover or focus, and checkboxes open a bottom bar to mark several orders paid. Checked orders and the order open in the drawer are tinted in the list. A drawer shows one order's payment (Expected, Received with an Enter or Edit link for the amount received, Remaining), items, details, and activity, with Mark paid, a Contact dropdown (the buyer's email and phone, call, write email from a template: Paid too much appears when more was received than the total (never on a refunded order, which returns the whole amount), Can't find their payment appears on unpaid and dropped orders when the student says they paid, Payment reminder is offered on unpaid and dropped orders, and paid and refunded orders get only a General message with no payment request), and a "···" menu for the rare actions (Change status, drop, refund); a row's "···" also offers entering the amount received. Change status (in every order's ··· menu, and on the status badge in the drawer) corrects a status set by mistake: a dialog lists every other status with its stock effect, explains the chosen change before it is confirmed, and saves an optional reason. A picked-up order (pickup mark set) that moves away from Paid, by Change status, Drop, or Record refund, shows the pickup warning with the date and officer and needs a reason before its confirm button enables; the reason is required by the server too. Such an order is flagged "Refunded after pickup" or "Changed after pickup" in its row and drawer, and its activity reads "… refunded this order after pickup" with the reason. Moving between Unconfirmed/Paid and Dropped/Refunded returns or retakes stock (retaking fails, unchanged, when the items no longer fit); moving an order that shows its total as received to Unconfirmed or Dropped restores the amount received from before it was marked paid. "Add to log" on the Activity heading records what happened (contacted, student will pay, student says they already paid, or clear) with an optional note, or under Other an entry on a topic the officer names with an optional description; each becomes part of the order's activity. Every change is confirmed in a small dialog. On phones, orders become cards and the drawer is full screen. Calls `GET /api/v1/shop/purchases`, `/purchases/counts`, `/purchases/:id`, and `PATCH` `/purchases/:id/payment`, `/amount-received`, and `/follow-up`, and `POST` `/purchases/:id/notes`; every call requires the `shop.purchases.review` permission. Signed-out and unpermitted visitors see no order data. |
| `/admin/shop/pickup` | `ShopPickupPage` | Officer pickup at the pickup table, reached from the navbar's Admin link or the Pickup link in the admin bar. Opens on every order ready for pickup (paid, not yet handed over), grouped A to Z by last name (or first name, a switch remembered per browser), with an A to Z rail that jumps to a letter (letters with no one are disabled; orders whose account is gone sit under #). Each card leads with the account's first and last name for the Husky Card check, with "goes by" when the preferred name differs. The progress line ("N left to pick up · M picked up") comes from the server. The list refreshes about every 15 seconds while the page is visible, on window focus, and when the tab is shown again, never overlapping requests. A confirmation holds the list in place: orders picked up elsewhere drop out, and newly ready orders wait until the officer types, changes the sort, dismisses the confirmation, or marks another order picked up. Search (sticky at the top, live as the officer types) finds any order across every payment status, with its state line: picked up, unconfirmed, dropped, or refunded orders say why they can't be handed over. Picked up saves and shows a confirmation with Undo and a dismiss control; the confirmation stays in the sticky top area (on a phone, floating just under the admin bar over the list) through typing, searching, sorting, the letter rail, and background refreshes until the next pickup, Undo, or dismissal; a stale tap is refused by the server and shows who picked the order up. Saves are reported only when the server says so. Calls `GET /api/v1/shop/purchases/pickup` for the ready list and counts, `GET /api/v1/shop/purchases?status=all&q=` for search, `GET /purchases/:id` after a conflict, and `PATCH /purchases/:id/pickup`; every call requires the `shop.purchases.review` permission. |
| `/admin/shop/insights` | `ShopInsightsPage` | Officer view of whether a social post moved sales. A 14, 30, or 90 day range; totals (orders, items sold, orders through tracked links, buyers who said Instagram); a chart that opens on **Orders** per day and switches to **Items** per day, both bars with a count scale and each post a numbered mark on its day, or to **By hour**: the range's orders counted by the Pacific hour they were placed (in three-hour groups below 50 orders), with the busiest bar labelled and named under the chart, and the arrow keys or pointer reading each bar; on the day charts, dates run along the bottom at an even interval (every 2 days for 14, weekly for 30, every 2 weeks for 90), and pointing at a day, or moving across days with the arrow keys, shows its date, orders and items, and posts. Clicking a day (or Enter) opens its details below the chart: totals, items sold by size, posts that went up that day, and **Show each order** for each order's time, items, and source (a post's tracked link or the buyer's checkout answer). A data table carries each chart for screen readers. With two or more posts, a comparison lines every post up on one scale, from its orders in the 3 days before (open dot) to the 3 days after (filled dot). **Log a post** saves a post's name, type (reel, post, story, other), when it went up, and an optional link, then shows its tracked link (`/shop?from=<code>`) to copy into the bio or story. Each post card shows orders in the 3 days before and after it with a plain comparison ("About 2.5× the 3 days before", "So far, …" while the window is open), orders through its link, a note when another post went up within 3 days (so the same orders count for both), the tracked link, and Delete behind a confirmation. Below, checkout answers to "How did you hear about this sale?" as bars, most common first with "Didn't answer" last, and a note that a rise after a post is a hint, not proof. Dropped orders are not counted. Calls `GET /api/v1/shop/insights`, `POST /insights/posts`, and `DELETE /insights/posts/:id`; every call requires `shop.purchases.review`. |
| `/admin/recruitment/campaigns` | `RecruitmentCampaignsPage` | Officer committee recruitment (`recruitment.manage`), reached from the navbar's Admin link or the Campaigns link in the admin bar. A table of campaigns with each committee, its form link, its closing time in Pacific time, and an Open or Closed badge from the server; Edit loads a campaign into the form, and Delete asks for confirmation first. The form adds a campaign or updates one (the committee is fixed while updating). The form link must be https, and the closing time is a date and time read on the officer's device clock and sent as an ISO time. Get Involved shows a committee's link only while its campaign is open. Calls `GET /api/v1/recruitment/admin/campaigns`, `PUT` and `DELETE` `/api/v1/recruitment/admin/campaigns/:committee` (the committee URL-encoded); every call requires `recruitment.manage`. |
| `/admin/shop/schedule` | `ShopSchedulePage` | Officer pickup schedule: a building and floor, an optional room, and up to 12 pickup days, each a date with start and end times. A live preview shows the card buyers see (`components/ShopPickupDetails.jsx`, worded like the pickup posters). Past days drop off on their own. Calls `GET` and `PUT /api/v1/shop/pickup`; saving requires `shop.purchases.review`. |
| `/elections` | `ElectionPage` | Static data from `assets/data/CandidateData.js` |
| `/electionfaq` | `ElectionsFAQPage` | Static data from `assets/data/ElectionFAQData.js` |
| `/privacy` | `PrivacyPage` | Static page describing Google Analytics, with the opt-out button when analytics is on for the build |
| `/get-involved` | `GetInvolvedPage` | Static committee leaders from `frontend/src/assets/data/teams/2026.js`; Creative application status from public `GET /api/v1/recruitment/:committee` (the Creative committee's campaign) |

The backend also serves `index.html` for each of these paths to enable deep linking (see [BACKEND.md](./BACKEND.md#spa-routes)).

### Events page

`/events` is IUGA's public calendar. It has year, month, week, and day views,
kept in the URL, and loads event records from the backend. Event details load
when opened and include RSVP when the event supports it. Officers with
`events.requests.manage` also see the request workspace below the calendar.
The homepage shows up to three upcoming events, or the most recent past events
when none are scheduled, and links to the calendar. See [EVENTS.md](./EVENTS.md)
for the visitor flow, data sources, and code map.

### Venmo checkout hold

Checkout from the bag calls `POST /api/v1/shop/holds` and navigates to `/shop/checkout/<holdId>`. The bag stays open on every failure and is kept until a purchase is confirmed. Removing a line on the checkout page also removes it from the bag. Cancelling returns to `/shop` with the bag unchanged. A student who leaves the checkout page can press Checkout again: the server cancels their earlier hold and starts a new one. In the bag, the steppers and typed quantities stop at a product's `perStudentLimit` from the catalog, counted across sizes; the `+` button and the product's Add button are disabled at the limit, and each bag line shows the limit. Lines keep the units they already hold, so lowering a quantity is never blocked. Before calling the hold route, checkout is still blocked when a product's units across sizes exceed the limit, which covers a limit lowered after items were added. The bag names the product and its limit, and the server enforces the same limit against the student's existing holds and purchases. An expired hold shows an email option that opens a prefilled message to `iuga@uw.edu` for students who already paid on Venmo but could not confirm; IUGA verifies those payments by hand.

### Maintenance banner

`ShopMaintenanceBanner` sits under the navigation on every page, inside `ShopCartProvider`. It shows only to a student with items in their cart: it reads `GET /api/v1/shop/status` on load and once a minute, and makes no request for an empty cart. With a maintenance time announced it shows that time and a countdown; once the time arrives, or while an officer has paused checkout, it says checkout is paused and the cart is saved. The checkout page's own timer already reflects the shorter hold.

While the finals sale is open (the catalog says `open` and its closing time is ahead), the home page shows `HomeShopPromo` right under the introduction, and `FinalsPromoBar` sits under the navigation on every page except shop and admin pages. `HomeShopPromo` also shows each bag's contents and pickup details from `GET /api/v1/shop/pickup` when officers have set them. Both use the server's prices and real closing date ("Ends today" or "Ends tomorrow" only when true in Pacific time) and disappear when the sale closes. A student can dismiss the bar for the rest of the visit.

### Cart checkout and payment returns

`context/ShopCartContext.jsx` owns the site-wide cart and checkout handoff.
The cart is stored in this tab's `sessionStorage` under `iuga_shop_cart`.
Starting checkout saves the exact submitted quantities under
`iuga_shop_checkout_<sessionId>` before leaving for Stripe.

While online checkout is not exposed in production, a 503 from `POST /api/v1/shop/checkout` keeps the bag open and shows the server's unavailable message, or a fixed notice when the response has none. The page does not redirect.

On `/shop?checkout=complete&session_id=<sessionId>`, signed-in shoppers wait for
the authenticated, buyer-scoped `GET /api/v1/shop/checkout/<sessionId>` to verify
payment. This read-only server check is the payment authority; neither the URL
nor browser storage proves payment. Pending, failed, or unavailable verification
leaves the cart intact and shows the unconfirmed-payment notice.

After a paid response, the saved handoff quantities are subtracted once from the
current cart, preserving items added since checkout began. The handoff key then
holds `processed` for the rest of the tab's session. After a reload, the same
return URL still requires fresh server verification, but does not subtract again
or show a false cart-mismatch warning. A never-processed missing or corrupt
handoff instead keeps the cart and shows the paid-but-unmatched warning.

The processed marker is written before the remaining cart, so a storage failure
cannot leave a consumable handoff that would subtract again on reload. Storage
errors leave the cart unchanged and show an unresolved confirmation. If the
marker was saved but the cart write failed, later visits preserve the cart rather
than risk removing newly added items. This is tab-local bookkeeping, not order
tracking or proof of payment.

---

## Data Flow

### Development Mode

In Vite dev mode, the frontend uses **mock data**:

- **Homepage and calendar events**: `useEventList` uses `MockCalendarData.js`
  and `MockUpcomingEvents.js` without fetching. The latter mirrors the events in
  `backend/publishedEvents.js` and adds samples dated relative to today, so the
  calendar always has something upcoming.
- **Single event details**: the listed mock event, with `mockEvent` from `MockCalendarData.js` supplying any RSVP fields it lacks. The calendar's RSVP answers locally after a short wait and sends no request, but it still needs a signed-in student

No backend is required for frontend development. The exception is the shop: it reads its catalog and prices from the API in both dev and production, because prices and sizes must never be duplicated in the frontend — in dev the Vite `/api` proxy to the backend must be running for live prices and sizes. Without it, `/shop` shows the read-only preview described in the routing table.

### Production Mode

In production, the frontend fetches from same-origin API routes:

- `GET /api/v1/events/upcoming` → homepage
- `GET /api/v1/events` → calendar
- `GET /api/v1/events/id/{eId}` → event details
- `POST /api/v1/events/rsvp` → RSVP from an event's details, signed in only

MSAL returns to the origin serving the frontend. `VITE_API_URL` is the backend address for development readiness checks, not the sign-in callback address.

## Site analytics

GA4 runs only in builds with `VITE_ENABLE_ANALYTICS=true`. Production sets it through `analytics: true` in `prod.jenkinsfile`; dev, staging, and local builds leave it off. Keep **Enhanced measurement** turned off in the `iuga.info` web data stream (`G-R1KY8FTRQE`): it would send its own page views with full URLs. Every visitor is counted by default. The `/privacy` page, linked from the footer, explains what is collected and lets a visitor turn analytics off; that choice is saved in their browser.

The app sends explicit public page views without query strings or fragments, plus product card views and checkout starts on `/shop`. Checkout starts count clicks, not completed holds or sales. GA4's engagement reporting estimates active time; the app does not send a separate timer. Sign-in data, Student Voice, checkout pages, and admin pages are out of scope.

After a deploy that changes analytics, verify in browser network tools and GA4 DebugView that no requests fire after a visitor turns analytics off, excluded routes send no events, and one public route change sends one view. Inspect the real request payloads as well as the report.

---

## Authentication

Authentication uses **Microsoft Azure AD** via the `@azure/msal-browser` and `@azure/msal-react` packages.

### Auth flow in the frontend

1. **User clicks "UW NetID Login"** → `signIn()` in `AuthContext.jsx` checks local backend readiness and opens `instance.loginPopup()`
2. **Microsoft sign-in popup** → user authenticates with UW credentials and returns to the Vite frontend origin (normally `http://localhost:3000/`; if Vite selects another port, it returns to that origin)
3. **`useAuth.jsx`**: acquires a token silently (or opens a consent popup when needed) → sends it to `POST /api/v1/user/login`
4. **Backend validates token** (via Microsoft Graph API) → creates server session → returns user data
5. **`AuthContext`** stores user data and sets `isAuthenticated = true` once the backend session is ready
6. **Navbar** shows user greeting + logout button instead of login button

The Vite callback origin must be registered as a SPA redirect URI in the Microsoft app registration. Vite normally uses `http://localhost:3000/`; if another port is selected, register that origin as well.

### Key files

- `authConfig.js` — MSAL app configuration (client ID, tenant, redirect URI)
- `context/AuthContext.jsx` — React Context provider for auth state
- `hooks/useAuth.jsx` — Token acquisition and backend handshake logic

The backend creates **server-side sessions** (express-session), so the frontend sends a session cookie on subsequent API calls.

---

## Styling

- **SCSS** with [7-1 architecture](https://sass-guidelin.es/#architecture)
- Compiled via `sass` (devDependency)
- Main entry: `src/stylesheets/main.scss` — imports only; no CSS rules
- Import order in `main.scss` follows the 7-1 convention: abstracts → vendors → base → layout → components → pages
- All design tokens (colors, fonts, spacing, radii, breakpoints) live in `abstracts/_variables.scss` and follow the `$[token-type]-*` naming convention
- Font: **Rubik** for all text, served from `public/font/` as variable font files
- Responsive breakpoints: the navigation drawer appears below `1024px` to keep
  links readable; page layout also uses the tablet breakpoint at `768px`
- Toast notifications: `react-toastify` for user feedback

### Theme

The site has a light theme and a dark theme. The events calendar uses its dark
palette for `#1a1a1a` pages, `#272727` surfaces, and white headings.

- **Which theme.** A visitor's own choice, stored in `localStorage` under
  `iuga-theme`; until they choose, their system setting
  (`prefers-color-scheme`), followed live. A choice in one tab reaches the
  site's other open tabs.
- **No flash.** An inline script in `index.html` sets `data-theme` on `<html>`
  before the first paint. `src/utils/theme.js` (`useTheme`) applies the same
  rule afterwards; `utils/theme.test.js` runs that script to keep them agreeing.
- **The switch.** `components/ThemeToggle.jsx`, in the navbar's right end at
  every width (outside the phone menu): a `role="switch"` button named "Dark
  theme", 60×44 px, with a visible focus ring, and no slide under reduced motion.
- **Colours.** Partials ask for a colour role, not a colour: `theme(heading)`
  becomes `var(--color-heading)`, and `theme-alpha(brand, 0.12)` a see-through
  shade of it. `abstracts/_theme.scss` lists every role's light and dark value
  (each light value is the colour it replaced), and `base/_theme.scss` sets them
  per `[data-theme]`. A few roles exist only in dark and take their light colour
  in place: `theme(line, #e4dce9)`. Colours that look the same in both themes
  (photo captions, the brand gradient) stay plain `$color-*` tokens.
  `stylesheets/theme.test.js` fails on an unknown role, a role missing from one
  theme, or a `theme()` call Sass left unresolved.
- **Exceptions.** The officer pages (`/admin/*`) follow the site theme with their own light and dark
  palettes (`abstracts/_admin.scss`, written as `--admin-*` properties by `base/_theme.scss`). Photos keep their own colours; the black
  logo and footer icons turn white through `--artwork-filter`. The events
  calendar keeps its own palette tokens (`docs/EVENTS.md`).

---

## Key Dependencies

| Package | Purpose |
|---|---|
| `react-router-dom` | Client-side routing |
| `@azure/msal-browser`, `@azure/msal-react` | UW Azure AD authentication |
| `react-ga4` | Google Analytics 4 |
| `react-toastify` | Toast notifications |
| `date-fns` | Date formatting |
| `gsap` | Events calendar animation: swipe steps and the year view's day overlay |
| `sass` | SCSS compilation |
| `@fortawesome/*` | Icon set |
