import { findPastEvent, groupByQuarter, joinPastEvents, pastEventWhen } from "./pastEvents";
import { normalizeEvent } from "./calendar/calendar";

const NOW = new Date("2026-12-24T12:00:00-08:00");

const published = (fields) =>
    normalizeEvent({
        eId: "record",
        eName: "Published event",
        eOrganizers: "IUGA",
        eStartDate: "2026-11-10T17:00:00-08:00",
        eEndDate: "2026-11-10T18:00:00-08:00",
        eDescription: "From Discord.",
        eLabels: ["Social"],
        ...fields,
    });

const recap = (fields) => ({
    id: "recap",
    name: "Recap",
    start: new Date("2026-10-06T16:15:00-07:00"),
    organizers: "IUGA",
    labels: ["Social"],
    summary: "What happened.",
    photos: [{ src: "a.webp", thumbnail: "a-small.webp", alt: "A room" }],
    ...fields,
});

describe("joinPastEvents", () => {
    test("lists published events and recaps together, newest first", () => {
        const joined = joinPastEvents([published()], [recap()], NOW);
        expect(joined.map((event) => event.name)).toEqual(["Published event", "Recap"]);
        expect(joined[0]).toMatchObject({ id: "record", summary: "From Discord.", photos: [] });
    });

    test("shows an event in both places once, with the record's details and the recap's story", () => {
        const joined = joinPastEvents(
            [published({ eName: "Current name", eLocation: "HUB 334", eLabels: ["Professional"] })],
            [recap({ eventId: "record", name: "Old name", organizers: "IUGA x WINFO" })],
            NOW,
        );
        expect(joined).toHaveLength(1);
        expect(joined[0]).toMatchObject({
            id: "recap",
            name: "Current name",
            location: "HUB 334",
            labels: ["Career"],
            organizers: "IUGA x WINFO",
            summary: "What happened.",
        });
        expect(joined[0].photos).toHaveLength(1);
    });

    test("leaves an event out until it ends, taking an hour when it has no end", () => {
        const running = published({ eStartDate: "2026-12-24T11:30:00-08:00", eEndDate: null });
        expect(joinPastEvents([running], [], NOW)).toEqual([]);
        expect(joinPastEvents([running], [], new Date("2026-12-24T12:30:00-08:00"))).toHaveLength(1);
    });

    test("points an uploaded image at the site root, whichever page shows it", () => {
        const thumbnailOf = (eThumbnailPath) => joinPastEvents([published({ eThumbnailPath })], [], NOW)[0].thumbnail;
        expect(thumbnailOf("uploads/a.png")).toBe("/uploads/a.png");
        expect(thumbnailOf("/assets/a.webp")).toBe("/assets/a.webp");
        expect(thumbnailOf("https://cdn.test/a.png")).toBe("https://cdn.test/a.png");
        expect(thumbnailOf(undefined)).toBeNull();
    });
});

test("an event is found by its own address and by its record id, so older links keep working", () => {
    const joined = joinPastEvents([published()], [recap({ eventId: "record" })], NOW);
    expect(findPastEvent(joined, "recap")).toBe(joined[0]);
    expect(findPastEvent(joined, "record")).toBe(joined[0]);
    expect(findPastEvent(joined, "nope")).toBeUndefined();
});

test("groupByQuarter follows UW quarters and keeps the order it is given", () => {
    const on = (id, date) => ({ id, start: new Date(date) });
    const groups = groupByQuarter([
        on("dec", "2026-12-08T17:30:00-08:00"),
        on("sep", "2026-09-01T00:00:00-07:00"),
        on("aug", "2026-08-31T23:00:00-07:00"),
        on("may", "2024-05-08T17:30:00-07:00"),
        on("jan", "2024-01-05T17:30:00-08:00"),
    ]);
    expect(groups.map(({ quarter, events }) => [quarter, events.map(({ id }) => id)])).toEqual([
        ["Autumn 2026", ["dec", "sep"]],
        ["Summer 2026", ["aug"]],
        ["Spring 2024", ["may"]],
        ["Winter 2024", ["jan"]],
    ]);
});

test("pastEventWhen shows the date and hours, or only the month when that is all that is known", () => {
    const start = new Date("2026-12-08T17:30:00-08:00");
    const text = (event) => pastEventWhen(event).replace(/\u202f/g, " ");
    expect(text({ start, end: new Date("2026-12-08T19:00:00-08:00") })).toBe("Tuesday, December 8, 2026 · 5:30–7:00 PM");
    expect(text({ start: new Date("2026-12-08T11:00:00-08:00"), end: new Date("2026-12-08T13:00:00-08:00") })).toBe(
        "Tuesday, December 8, 2026 · 11:00 AM–1:00 PM",
    );
    expect(text({ start, end: null })).toBe("Tuesday, December 8, 2026 · 5:30 PM");
    expect(text({ start, end: null, monthOnly: true })).toBe("December 2026");
});
