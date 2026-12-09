import { describe, expect, it } from "vitest";
import { appleCalendarFile, googleCalendarLink } from "./eventExport";

const event = {
  id: "iuga-event",
  name: "Panel, Q&A",
  description: "Bring a friend\nLOCATION:Not a field",
  start: new Date("2026-07-09T18:00:00-07:00"),
  end: new Date("2026-07-09T19:00:00-07:00"),
  location: "mgh 241",
};
const origin = "https://iuga.info";

describe("calendar exports", () => {
  it("prefills a Google event with the original location and UTC times", () => {
    const url = new URL(googleCalendarLink(event, origin));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("text")).toBe(event.name);
    expect(url.searchParams.get("dates")).toBe(
      "20260710T010000Z/20260710T020000Z",
    );
    expect(url.searchParams.get("location")).toBe(event.location);
    const details = url.searchParams.get("details");
    expect(details).toContain("https://iuga.info/events?event=iuga-event");
    expect(details).toContain("https://www.google.com/maps/");
    const directions = new URL(details.split("Directions: ")[1]);
    expect(directions.searchParams.get("query")).toContain("1851 NE Grant Ln");
  });

  it("exports Apple directions with calendar-safe text and the same event link", () => {
    const file = appleCalendarFile(
      { ...event, location: "Mary Gates Hall, Room 241" },
      origin,
    ).replace(/\r\n /g, "");
    expect(file).toContain("DTSTART:20260710T010000Z\r\n");
    expect(file).toContain("DTEND:20260710T020000Z\r\n");
    expect(file).toContain("SUMMARY:Panel\\, Q&A\r\n");
    expect(file).toContain("LOCATION:Mary Gates Hall\\, Room 241\r\n");
    expect(file).toContain("Bring a friend\\nLOCATION:Not a field");
    expect(file).toContain("https://maps.apple.com/");
    expect(file).toContain("URL:https://iuga.info/events?event=iuga-event\r\n");
  });

  it.each(["Zoom", "MGH and HUB", "CHUB 241", "CY1", ""])(
    "keeps an unresolved location %j without directions",
    (location) => {
      const url = new URL(googleCalendarLink({ ...event, location }, origin));
      expect(url.searchParams.get("location") ?? "").toBe(location);
      expect(url.searchParams.get("details")).not.toContain("google.com/maps");
    },
  );

  it.each([
    ["ee1 105", "Electrical and Computer Engineering Building"],
    ["iStartup Lab, mgh 310", "Mary Gates Hall"],
    ["Odegaard Undergrad Library, Room 220", "Odegaard Library"],
  ])("resolves a Registrar alias %j", (location, building) => {
    const url = new URL(googleCalendarLink({ ...event, location }, origin));
    const directions = new URL(
      url.searchParams.get("details").split("Directions: ")[1],
    );
    expect(directions.searchParams.get("query")).toContain(building);
  });

  it("preserves a Seattle winter start when the date rolls over in UTC", () => {
    const start = new Date("2026-12-02T18:00:00-08:00");
    expect(appleCalendarFile({ ...event, start, end: null }, origin)).toContain(
      "DTSTART:20261203T020000Z",
    );
  });

  it("ends a start-only event an hour after it starts", () => {
    const url = new URL(googleCalendarLink({ ...event, end: null }, origin));
    expect(url.searchParams.get("dates")).toBe(
      "20260710T010000Z/20260710T020000Z",
    );
    expect(appleCalendarFile({ ...event, end: null }, origin)).toContain(
      "DTEND:20260710T020000Z",
    );
  });

  it("exports nothing for an event without a valid start", () => {
    expect(
      googleCalendarLink({ ...event, start: new Date(NaN) }, origin),
    ).toBeNull();
    expect(
      appleCalendarFile({ ...event, start: new Date(NaN) }, origin),
    ).toBeNull();
  });

  it("folds long multibyte lines without breaking their text", () => {
    const name = "🐾".repeat(100);
    const file = appleCalendarFile({ ...event, name }, origin);
    expect(
      file
        .split("\r\n")
        .every((line) => new TextEncoder().encode(line).length <= 75),
    ).toBe(true);
    expect(file.replace(/\r\n /g, "")).toContain(`SUMMARY:${name}\r\n`);
  });
});
