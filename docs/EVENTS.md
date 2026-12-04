# Events in IUGA

IUGA shows events in two places. The homepage highlights up to three upcoming events. The `/events` page is the full calendar, where visitors can browse dates, read event details, and RSVP. Officers with the right permissions also see the event request workspace below the calendar.

This guide follows the event from its source, through the API and page, to the controls a visitor uses. The current route is `frontend/src/pages/Events.jsx`.

## How an event gets into the calendar

The calendar reads event records from the backend. IUGA creates those records in two ways:

1. **An officer request is approved.** An officer submits a request in Event operations. Leadership approval creates an `Events` record and links it to the request. The new record then appears in the public event list.
2. **An event is added directly.** Events that need a poster, public categories, or an outside sign-up link are listed in `backend/publishedEvents.js`. The server inserts these records at startup if their IDs are not already in the database. It does not overwrite records that already exist.

The event request and the published event are separate records. A request is planning and review work. The published event is what the homepage and calendar display. See [BACKEND.md](./BACKEND.md) for the API contract and instructions for adding a directly published event.

## What visitors see

### Homepage

`App.jsx` requests `GET /api/v1/events/upcoming`. The API returns the three nearest events whose start time is in the future. `Home.jsx` sorts and displays those events with their Pacific date and time. Each one links to `/events`; the empty state links there too.

In development, the app supplies sample events instead of making that request.

### Calendar page

`App.jsx` routes `/events` to `pages/Events.jsx`. The calendar is public, so visitors do not need to sign in to browse it. Its event list comes from `GET /api/v1/events/` in production and from sample data in development.

`useEventList.js` owns loading, failure, retry, and refresh behavior. If a refresh starts while events are already visible, the page keeps showing that list. Signing in or out triggers a refresh so the event summaries reflect the current visitor's RSVP status. `Events.jsx` turns API records into the calendar's display format once with `normalizeEvent` from `utils/calendar/calendar.js`.

The page shows a loading message before the first list arrives. If loading fails, it shows an error and a Try again button. The calendar and event list are shared across all four views:

| View | URL example | What it shows |
|---|---|---|
| Year | `/events` | The months that contain events, newest first. Selecting a day opens its events in an overlay. |
| Month | `/events?view=month&date=2026-10-20` | A month grid with event chips. The days leading in from the month before and trailing into the month after show their real date, muted, with their events. Selecting a date opens that day; selecting an event opens its details. |
| Week | `/events?view=week&date=2026-10-20` | Seven days on an hourly time grid, scrolled so the week's earliest event, by time of day, starts at the top. Selecting an event opens its details. The weekday headers are labels: selecting one stays in the week. |
| Day | `/events?view=day&date=2026-10-20` | One day's time grid, scrolled to its first event. Selecting an event opens its details in a popover centred over the event, since a day's events leave no room beside them, with the date beside Close in place of View day. |

`useCalendarView.js` keeps the selected view and date in the URL. Year is the default, so its `view` parameter is omitted. Dates use the Pacific calendar day (`YYYY-MM-DD`), which keeps the selected day stable across reloads and time zones. Changing views keeps the date; selecting a day from a calendar view switches to the day view. Each navigation step adds a browser history entry, so Back retraces it. Other query parameters are preserved.

`CalendarControls.jsx` provides Today, previous and next, the current date range, and the view switch. Year view covers the whole archive and has no previous/next controls. On smaller screens, the date range becomes a date picker and the view switch becomes a dropdown. Month, week, and day views also show `MiniMonth` beside the main view; selecting a date there changes the selected date without changing the current view. The colour key lists the calendar's event categories and is also the tag filter (`Legend.jsx`, `hooks/useTagFilter.js`): each category is a checkbox, and turning one off hides its events from every view and from the mini month and date picker. An event shows while any of its categories is on, and is drawn in the colour of one that is; an event with no category is drawn and filtered as Academic. Every category is on by default. The filter lives in the URL beside the view and date, as `tags` listing the categories that are on (`/events?tags=academic,social`), left out while all are on; changing it replaces the current history entry, so Back still steps through views and dates. Show all turns every category back on. Previous events are not filtered: they carry no categories. A sideways swipe across the main view can move month, week, or day just like the arrows; the arrows remain available for keyboard and assistive technology users. Diagonal drags scroll without stepping, and edge swipes remain available for the browser's Back gesture. Steps are immediate under reduced motion.

Calendar dates and times use `America/Los_Angeles`. `normalizeEvent` converts the API's `e*` fields into the values used by the views and maps the stored `Professional` label to the displayed `Career` label. `utils/calendar/calendar.js` contains the date formatting, event grouping, month grids, and time-grid calculations.

## Event details and RSVP

**Add to calendar** opens a prefilled Google Calendar event or downloads an Apple Calendar `.ics` file. Visitors can use it without signing in. Saving does not RSVP or sync later changes. The saved event links back to `/events?event=<event-id>` for the current listing. When the event has no usable end time, the saved event ends one hour after it starts.

The export keeps the published location text. It adds a Google Maps or Apple Maps link when the location, or a part separated by a comma or semicolon, starts with a recognized Seattle main-campus building code or name, such as `mgh 241`. Ambiguous matches and buildings without a street address do not get directions.

To refresh `frontend/src/utils/calendar/uwSeattleBuildings.json`, query the [UW Facilities Buildings layer](https://gis.maps.uw.edu/federated/rest/services/PublicData/PublicData/FeatureServer/12) for active facilities with site `UWS` or `Seattle Main Campus`. Request `FacNum`, `FacCode`, `FacName`, and `Address`; deduplicate identical records by `FacNum` and store `[FacCode, FacName, Address]` rows sorted by code. Check conflicts before updating the snapshot. Use the [Registrar directory](https://www.washington.edu/students/reg/buildings.html) to cross-check aliases in `eventExport.js`; add an alias only when UW identifies the same facility.

A visitor opens details by selecting an event. Month, week, and day views use `EventPopover`; year view uses `DayOverlay`. Both render `EventDetail`, so the event information and RSVP behavior stay consistent. On a phone, the popover opens above or below its event and stays below the site navigation (`utils/calendar/popover.js`). In every view the popover stays inside the calendar and below the site navigation: it never reaches past the line above Previous events or over the navigation, and as the page scrolls on it goes up under the navigation with the calendar rather than staying over the event recaps. Once open, the popover is part of the page: it scrolls with its event instead of being repositioned to stay on screen, follows the event when a week or day grid scrolls inside itself, and is placed again only when the window changes width. A tap on a month chip or a week event opens its popover, as on a wide screen, so the phone chips stay at the 24px minimum target; a tap on a day's empty space opens that day.

The event list does not include every detail. When an event's details are first shown, `EventRsvpContext.jsx` requests `GET /api/v1/events/id/:eId` and shares the result between open event details. It also tracks RSVPs made during the current sign-in session. If sign-in state changes, it clears those session-specific details and RSVP markers so they cannot carry over to another visitor.

The RSVP block depends on the event and visitor:

- Once an event starts, its RSVP block is hidden.
- Events with built-in RSVP require sign-in. If the event has questions, the visitor answers them before submitting; if it has none, one press submits the RSVP.
- A successful RSVP is confirmed in the event details. The backend rejects duplicate RSVPs, invalid answers, and RSVPs after the event starts.
- An upcoming event with an outside sign-up link shows that link whether or not built-in RSVP is enabled.
- If neither sign-up option is available, the details say RSVP is unavailable.

In development, sample event details come from the mock data and RSVP succeeds locally after a short delay. No RSVP request is sent to the backend.

## Officer event requests

Visitors with `events.requests.manage` see Event operations below the public calendar. `EventOperations.jsx` lists requests, lets officers filter and search them, and opens a request's details. Officers can submit an event request with its name, group, dates, audience, and description. Leadership reviews the request; after approval, the backend creates the event record used by the public calendar.

Each request tracks these checkpoints: proposal, meeting, finance, room, marketing, purchases, completion, and review. The UI receives separate permissions for leadership approval, finance, and purchase completion. The backend enforces those permissions too; hiding a control in the UI is not the access check.

The request workspace calls `/api/v1/event-requests`. See [BACKEND.md](./BACKEND.md), under “Event administration,” for the routes, permission rules, and request lifecycle.

## Previous event recaps

The `Previous events` section below the calendar is a separate, local collection. `PastEvents.jsx` reads entries from `assets/data/PastEventsData.js`; it does not fetch them from the event API. Each entry has event copy and a list of photos. `PastEventCard.jsx` shows the recap, and `PhotoLightbox.jsx` opens the photos in a viewer rendered outside the calendar's layout.

The photo viewer keeps its arrows and caption in a fixed, viewport-sized frame while photos load or change. The full photo sits over a blurred copy of its thumbnail, so photos of different proportions fit without moving the controls. Arrow buttons, arrow keys, taps on either half of the photo, and swipes move through the set. Clicking the caption does not navigate.

Each photo has a full-size WebP and a smaller thumbnail in `assets/gallery/past-events/`. `scripts/past-event-photo.sh` prepares the files. Add or change the recap in `PastEventsData.js` and keep the photo names and alt text there in sync with the files.

## Where to look in the code

| Path | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Routes `/` and `/events`. |
| `frontend/src/components/HomeEvents.jsx` | Loads and displays the homepage event teaser through `useEventList`. |
| `frontend/src/pages/Events.jsx` | Composes the calendar, views, previous event recaps, and officer workspace. |
| `frontend/src/hooks/useEventList.js` | Loads the public event list and owns its loading, failure, and retry states. |
| `frontend/src/hooks/useCalendarView.js` | Reads and updates the selected view and date in the URL. |
| `frontend/src/components/eventsCalendar/` | Calendar controls, views, event details, RSVP context, and previous-event section. |
| `frontend/src/components/EventOperations.jsx` | Officer request list, filters, form, and request details. |
| `frontend/src/utils/calendar/calendar.js` | Event normalization, grids, and Pacific dates and times for both the homepage and calendar. |
| `frontend/src/assets/data/PastEventsData.js` | Local previous-event copy and photo references. |
| `frontend/src/stylesheets/components/eventsCalendar/` | Styles for the calendar components, scoped to `.eventsCalendar`. |
| `backend/routes/api/v1/controllers/events.js` | Public event list and details, RSVP handling, and participant endpoints. |
| `backend/routes/api/v1/controllers/eventRequests.js` | Officer request workflow and publication on approval. |
| `backend/publishedEvents.js` | Directly maintained event records seeded at server startup. |

## Tests

- `frontend/src/pages/Events.test.jsx` covers calendar navigation and the event list on `/events`.
- `frontend/src/components/eventsCalendar/` has focused tests for the views, date picker, event details, and RSVP behavior.
- `frontend/src/pages/Events.a11y.test.jsx` checks the calendar and its overlays with axe.
- `frontend/src/components/eventsCalendar/calendarStyles.test.js` and `contrast.test.js` check the compiled calendar styles and colour contrast.
- `backend/test/events.test.js` covers public event data and RSVP routes; `backend/test/event-requests.test.js` covers the request workflow and publishing
