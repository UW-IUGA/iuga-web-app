/*
Purpose: Make one list of previous events out of the published events that have ended and the
  recaps kept in PastEventsData, and give each one its address, quarter, and date text.

Expected Request Information:
- events: published events as normalizeEvent returns them.
- recaps: entries in PastEventsData's format.

Expected Response Information:
- Previous events, newest first: { id, recordId, name, start, end, monthOnly, location, organizers,
  labels, summary, thumbnail, photos, guests, host }. photos is empty and thumbnail null when there are none.
*/

import {
    FALLBACK_DURATION_MINUTES,
    filterByTags,
    formatClockTime,
    formatFullDate,
    formatMonthYear,
    zonedParts,
} from "./calendar/calendar";

const MINUTE_MS = 60_000;

export const PAST_EVENTS_PATH = "/events/past";
export const pastEventPath = (event) => `${PAST_EVENTS_PATH}/${event.id}`;

const endOf = (event) => event.end ?? new Date(event.start.getTime() + FALLBACK_DURATION_MINUTES * MINUTE_MS);

// Older records store "uploads/…" with no leading slash, which only resolves on top-level pages.
const fromSiteRoot = (path) => (!path || /^(\/|https?:)/i.test(path) ? path || null : `/${path}`);

const fromRecap = (recap) => ({ ...recap, recordId: null, end: recap.end ?? null, thumbnail: null });

// The published record has the current details; the recap has the story, photos, and co-hosts.
const fromRecord = (event, recap) => ({
    ...recap,
    id: recap?.id ?? event.id,
    recordId: event.id,
    name: event.name,
    start: event.start,
    end: event.end,
    monthOnly: false,
    location: event.location,
    labels: event.labels,
    organizers: recap?.organizers ?? event.organizers,
    summary: recap?.summary ?? event.description,
    thumbnail: fromSiteRoot(event.thumbnail),
    photos: recap?.photos ?? [],
});

export function joinPastEvents(events, recaps, now) {
    const recapByRecord = new Map(recaps.filter(({ eventId }) => eventId).map((recap) => [recap.eventId, recap]));
    const publishedIds = new Set(events.map(({ id }) => id));

    return [
        ...events.map((event) => fromRecord(event, recapByRecord.get(event.id))),
        ...recaps.filter(({ eventId }) => !publishedIds.has(eventId)).map(fromRecap),
    ]
        .filter((event) => endOf(event) <= now)
        .sort((a, b) => b.start - a.start);
}

// A published event's address changes when it gains a recap, so its record id keeps working too.
export const findPastEvent = (pastEvents, id) =>
    pastEvents.find((event) => event.id === id) ?? pastEvents.find((event) => event.recordId === id);

// UW's academic quarters by month: autumn begins in late September.
const quarterOf = (date) => {
    const { year, month } = zonedParts(date);
    const season = month < 3 ? "Winter" : month < 6 ? "Spring" : month < 8 ? "Summer" : "Autumn";
    return `${season} ${year}`;
};

export function groupByQuarter(pastEvents) {
    const groups = new Map();
    for (const event of pastEvents) {
        const quarter = quarterOf(event.start);
        groups.set(quarter, [...(groups.get(quarter) ?? []), event]);
    }
    return [...groups].map(([quarter, events]) => ({ quarter, events }));
}

export const inCategory = (pastEvents, category) => (category ? filterByTags(pastEvents, [category]) : pastEvents);

// "5:30–7:00 PM", or "11:00 AM–1:00 PM" when the hours cross noon.
function hours({ start, end }) {
    const from = formatClockTime(start);
    if (!end) return from;
    const to = formatClockTime(end);
    const sameHalf = from.slice(-2) === to.slice(-2);
    return `${sameHalf ? from.slice(0, -2).trim() : from}–${to}`;
}

export const pastEventWhen = (event) =>
    event.monthOnly ? formatMonthYear(event.start) : `${formatFullDate(event.start)} · ${hours(event)}`;

export const pastEventWhenWhere = (event) => [pastEventWhen(event), event.location].filter(Boolean).join(" · ");
