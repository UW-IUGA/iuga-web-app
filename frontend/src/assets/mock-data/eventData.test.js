import { expect, it } from "vitest";
import { buildEventYear } from "./eventData";

const today = new Date(2026, 9, 6, 9, 0);
const sameDay = (iso, day) => new Date(iso).toDateString() === day.toDateString();

it("builds the same packed year for the same day, with ids the RSVP lookup can tell apart", () => {
    const events = buildEventYear(today);
    expect(buildEventYear(today)).toEqual(events);
    expect(new Set(events.map((event) => event.eId)).size).toBe(events.length);
    expect(events.filter((event) => sameDay(event.eStartDate, today)).length).toBeGreaterThanOrEqual(8);
    const worstDay = events.filter((event) => sameDay(event.eStartDate, new Date(2026, 9, 8)));
    expect(worstDay.length).toBeGreaterThanOrEqual(15);
    expect(worstDay.filter((event) => new Date(event.eStartDate).getHours() === 12 && new Date(event.eStartDate).getMinutes() === 0).length).toBeGreaterThanOrEqual(4);
    expect(events.some((event) => new Date(event.eEndDate) - new Date(event.eStartDate) > 24 * 3600000)).toBe(true);
    expect(events.every((event) => new Date(event.eEndDate) >= new Date(event.eStartDate))).toBe(true);
});

