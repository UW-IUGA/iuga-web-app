# Events in IUGA

IUGA shows events in two places. The homepage highlights up to three upcoming events. The `/events` page is the full calendar, where visitors can browse dates, read event details, and follow each event's sign-up link.

This guide follows the event from its source, through the API and page, to the controls a visitor uses. The current route is `frontend/src/pages/Events.jsx`.

## How an event gets into the calendar

The calendar reads event records from the backend. A verified RSO officer submits an event with `/event`, and a moderator approves it in Discord. Approval creates an `Events` record and links it to the submission. See [DISCORD.md](./DISCORD.md#event-approval).

The Discord submission and the published event are separate records. The submission is the moderation record. The published event is what the homepage and calendar display. See [BACKEND.md](./BACKEND.md) for the API contract.

Officers plan events in Google Sheets, not on the website.

## What visitors see

### Homepage

`App.jsx` requests `GET /api/v1/events/upcoming`. The API returns the three nearest events whose start time is in the future. `Home.jsx` sorts and displays those events with their Pacific date and time. Each one links to `/events`; the empty state links there too.

In development, the app supplies sample events instead of making that request.

### Calendar page

`App.jsx` routes `/events` to `pages/Events.jsx`. The calendar is public, so visitors do not need to sign in to browse it. Its event list comes from `GET /api/v1/events/` in production and from sample data in development.

`useEventList.js` owns loading, failure, retry, and refresh behavior. If a refresh starts while events are already visible, the page keeps showing that list. `Events.jsx` turns API records into the calendar's display format once with `normalizeEvent` from `utils/calendar/calendar.js`.

The page shows a loading message before the first list arrives. If loading fails, it shows an error and a Try again button. The calendar and event list are shared across all four views:

| View | URL example | What it shows |
|---|---|---|
| Year | `/events` | The months that contain events, newest first. Selecting a day opens its events in an overlay. |
| Month | `/events?view=month&date=2026-10-20` | A month grid with event chips. The days leading in from the month before and trailing into the month after show their real date, muted, with their events. Selecting a date opens that day; selecting an event opens its details. |
| Week | `/events?view=week&date=2026-10-20` | Seven days on an hourly time grid, scrolled so the week's earliest event, by time of day, starts at the top. Selecting an event opens its details. The weekday headers are labels: selecting one stays in the week. |
| Day | `/events?view=day&date=2026-10-20` | One day's time grid, scrolled to its first event. Selecting an event opens its details in a popover centred over the event, since a day's events leave no room beside them, with the date beside Close in place of View day. |

`useCalendarView.js` keeps the selected view and date in the URL. Year is the default, so its `view` parameter is omitted. Dates use the Pacific calendar day (`YYYY-MM-DD`), which keeps the selected day stable across reloads and time zones. Changing views keeps the date; selecting a day from a calendar view switches to the day view. Each navigation step adds a browser history entry, so Back retraces it. Other query parameters are preserved.

`CalendarControls.jsx` provides Today, previous and next, the current date range, and the view switch. Year view covers the whole archive and has no previous/next controls. On smaller screens, the date range becomes a date picker and the view switch becomes a dropdown. Month, week, and day views also show `MiniMonth` beside the main view; selecting a date there changes the selected date without changing the current view. The colour key lists the calendar's event categories and is also the tag filter (`Legend.jsx`, `hooks/useTagFilter.js`): each category is a checkbox, and turning one off hides its events from every view and from the mini month and date picker. An event shows while any of its categories is on, and is drawn in the colour of one that is; an event with no category is drawn and filtered as Academic. Every category is on by default. The filter lives in the URL beside the view and date, as `tags` listing the categories that are on (`/events?tags=academic,social`), left out while all are on; changing it replaces the current history entry, so Back still steps through views and dates. Show all turns every category back on. The full list of previous events has its own category filter, which the calendar's does not change. A sideways swipe across the main view can move month, week, or day just like the arrows; the arrows remain available for keyboard and assistive technology users. Diagonal drags scroll without stepping, and edge swipes remain available for the browser's Back gesture. Steps are immediate under reduced motion.

Calendar dates and times use `America/Los_Angeles`. `normalizeEvent` converts the API's `e*` fields into the values used by the views and maps the stored `Professional` label to the displayed `Career` label. `utils/calendar/calendar.js` contains the date formatting, event grouping, month grids, and time-grid calculations.

## Event details and sign-up links

A visitor opens details by selecting an event. Month, week, and day views use `EventPopover`; year view uses `DayOverlay`. Both render `EventDetail`, so the event information and sign-up link stay consistent. On a phone, the popover opens above or below its event and stays below the site navigation (`utils/calendar/popover.js`). In every view the popover stays inside the calendar and below the site navigation: it never reaches past the line above Previous events or over the navigation, and as the page scrolls on it goes up under the navigation with the calendar rather than staying over the event recaps. Once open, the popover is part of the page: it scrolls with its event instead of being repositioned to stay on screen, follows the event when a week or day grid scrolls inside itself, and is placed again only when the window changes width. A tap on a month chip or a week event opens its popover, as on a wide screen, so the phone chips stay at the 24px minimum target; a tap on a day's empty space opens that day.

The event list includes everything the details show, so opening an event sends no request.

The site has no built-in RSVP; IUGA uses Discord and outside tools such as Luma. The attendance block in `EventRsvp.jsx` works like this:

- An upcoming event with an outside sign-up link shows that link, named for its platform when the host is known (`utils/eventLink.js`). Only `http` and `https` links are shown.
- An upcoming event without one shows no attendance block.
- Once an event starts, the block is hidden.

## Organizers

The Organizers row in `EventDetail` turns the event's organizer text into each host's logo and short name (`utils/eventOrganizer.js`):

- Co-hosts are split on `x`, `×`, `and`, `&`, `+`, `/`, and commas, so "IUGA x Winfo" shows two hosts. They sit side by side and wrap when the panel is narrow.
- Each part is matched, ignoring case and extra spaces, against organization profiles in `assets/data/ResourcesData.js`: every Resources entry plus `unlistedOrganizations` (organizations such as IUGA that host events but have no Resources card). A profile matches by its `rName`, `rShortName`, or any of its `rAliases`.
- A matched host shows its `rImage` on a white disc, so logos drawn for a light page stay readable in the dark theme, and its `rShortName` (or `rName`). A profile with `rImageWordmark` (a wide logo such as IUGA's) is sized to the disc's width so its corners stay inside it. Both are one link: to `rPage` when the profile has one, otherwise to the host's card on `/resources` (`#resource-<short name>`), which the Resources page scrolls to.
- A part that matches no profile is shown as entered, with no logo or link.

To add an organizer, add a profile in that format: to a `resources` category if it belongs on the Resources page, or to `unlistedOrganizations` if not. No code changes are needed.

## Previous events

Below the calendar, `PastEvents.jsx` shows a wall of photo albums chosen by IUGA, a link to every previous event, and an email draft for organizations that want to collaborate. The albums are recaps listed by id in `photoAlbums` at the end of `assets/data/PastEventsData.js`. To change them, edit that list: its order is the order on the page, the first album is the large photo, and each album shows its recap's first photo. The wall is laid out for six.

`/events/past` (`pages/PastEventsArchive.jsx`) lists every previous event. It joins two sources into one list (`utils/pastEvents.js`):

- **Published events** from the event API. An event joins the list once it ends, with no code change. One with no end time counts as an hour long.
- **Recaps** in `assets/data/PastEventsData.js`, which add photos, a fuller story, co-hosts, or an event that was never published.

A recap names its published event in `eventId`. That event is then listed once: its name, date, place, and categories come from the published record, and its co-hosts, story, and photos from the recap. The ids are the live site's, so staging can list such an event twice.

The list shows rows by quarter, twelve at first. Its category filter lives in the URL (`/events/past?category=Career`), so a filtered list can be shared. The URL also records how many events are listed (`show=36`), and `useEventList` keeps the last list it loaded, so Back returns a visitor to their place. Other organizations' events are listed under their own host. If published events cannot load, the recaps still show, with a way to retry, and stay on screen while it retries.

Each event has its own page at `/events/past/<id>` (`pages/PastEvent.jsx`) with its story and photos. Its breadcrumb leads to Events for a photo album, and through Previous events for any other event. The id is the recap's, or the published event's; a published event's id keeps working after it gains a recap. An event with no photos shows its published image, or a contour drawing when it has none or the image is missing.

The photo viewer keeps its arrows and caption in a fixed, viewport-sized frame while photos load or change. The full photo sits over a blurred copy of its thumbnail, so photos of different proportions fit without moving the controls. Arrow buttons, arrow keys, taps on either half of the photo, and swipes move through the set. Clicking the caption does not navigate.

Each photo has a full-size WebP and a smaller thumbnail in `assets/gallery/past-events/`. `scripts/past-event-photo.sh` prepares the files. Add or change the recap in `PastEventsData.js` and keep the photo names and alt text there in sync with the files.

## Where to look in the code

| Path | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Routes `/` and `/events`. |
| `frontend/src/components/HomeEvents.jsx` | Loads and displays the homepage event teaser through `useEventList`. |
| `frontend/src/pages/Events.jsx` | Composes the calendar, views, and previous event recaps. |
| `frontend/src/hooks/useEventList.js` | Loads the public event list and owns its loading, failure, and retry states. |
| `frontend/src/hooks/useCalendarView.js` | Reads and updates the selected view and date in the URL. |
| `frontend/src/components/eventsCalendar/` | Calendar controls, views, event details, and previous-event section. |
| `frontend/src/utils/calendar/calendar.js` | Event normalization, grids, and Pacific dates and times for both the homepage and calendar. |
| `frontend/src/utils/pastEvents.js` | Joins published events with recaps; addresses, quarters, and dates. |
| `frontend/src/pages/PastEventsArchive.jsx` | The full list of previous events. |
| `frontend/src/pages/PastEvent.jsx` | One previous event's page. |
| `frontend/src/assets/data/PastEventsData.js` | Previous-event recaps, photo references, and the photo albums on the Events page. |
| `frontend/src/stylesheets/components/eventsCalendar/` | Styles for the calendar components, scoped to `.eventsCalendar`. |
| `backend/routes/api/v1/controllers/events.js` | Public event list and details. |
| `backend/eventPublication.js` | Saves an approved Discord submission's event and its approval in one transaction. |

## Tests

- `frontend/src/pages/Events.test.jsx` covers calendar navigation and the event list on `/events`.
- `frontend/src/components/eventsCalendar/` has focused tests for the views, date picker, event details, organizers, and the sign-up link.
- `frontend/src/utils/pastEvents.test.js` covers joining published events with recaps, quarters, and dates.
- `frontend/src/components/eventsCalendar/PastEvents.test.jsx`, `frontend/src/pages/PastEventsArchive.test.jsx`, and `frontend/src/pages/PastEvent.test.jsx` cover the photo wall, the full list, and the event page.
- `frontend/src/utils/eventOrganizer.test.js` covers organizer matching and co-host splitting.
- `frontend/src/pages/Events.a11y.test.jsx` checks the calendar and its overlays with axe.
- `frontend/src/components/eventsCalendar/calendarStyles.test.js` and `contrast.test.js` check the compiled calendar styles and colour contrast.
- `backend/test/events.test.js` covers public event data and that the retired RSVP routes are gone; `backend/test/discord-event-publication.replset.test.js` covers publishing an approved Discord submission against a MongoDB replica set
