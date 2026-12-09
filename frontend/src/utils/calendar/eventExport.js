import buildings from "./uwSeattleBuildings.json";

// Registrar aliases verified against the GIS facility, not guessed from similar codes.
const alternateCodes = { ECE: "EE1" };
const alternateNames = { OUG: "Odegaard Undergrad Library" };
const key = (text) => text.toUpperCase().trim().replace(/\s+/g, " ");
const directory = buildings.map(([code, name, address]) => ({
  codes: [key(code), ...(alternateCodes[code] ? [alternateCodes[code]] : [])],
  names: [
    key(name),
    ...(alternateNames[code] ? [key(alternateNames[code])] : []),
  ],
  // Some directory addresses are only "Main Campus Seattle" and don't locate a building.
  destination: /^\d/.test(address) ? `${name}, ${address}` : null,
}));

function findBuilding(location) {
  const text = key(location);
  const starts = [
    0,
    ...Array.from(
      text.matchAll(/[,;]\s*/g),
      (match) => match.index + match[0].length,
    ),
  ];
  const matches = new Map();
  for (const start of starts) {
    for (const building of directory) {
      const alias = [...building.names, ...building.codes].find(
        (value) =>
          text.startsWith(value, start) &&
          !/^[\p{L}\p{N}]/u.test(text.slice(start + value.length)),
      );
      if (alias && !matches.has(building))
        matches.set(building, { start, end: start + alias.length });
    }
  }
  if (matches.size !== 1) return null;
  const [[building, { start, end }]] = matches;
  const remaining = `${text.slice(0, start)} ${text.slice(end)}`;
  const remainingTokens = remaining.split(/[^\p{L}\p{N}]+/u);
  const ambiguous = directory.some(
    (candidate) =>
      candidate !== building &&
      (candidate.codes.some((code) => remainingTokens.includes(code)) ||
        candidate.names.some((name) => remaining.includes(name))),
  );
  return ambiguous ? null : building.destination;
}

function detailsFor(event, origin, provider) {
  const eventUrl = event.id ? new URL("/events", origin) : null;
  eventUrl?.searchParams.set("event", event.id);
  const destination = findBuilding(event.location ?? "");
  let map;
  if (destination) {
    map =
      provider === "google"
        ? new URL("https://www.google.com/maps/search/?api=1")
        : new URL("https://maps.apple.com/search");
    map.searchParams.set("query", destination);
  }
  return {
    eventUrl,
    description: [
      event.description,
      eventUrl && `IUGA event: ${eventUrl}`,
      map && `Directions: ${map}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

const validDate = (date) =>
  date instanceof Date && Number.isFinite(date.getTime());
// Without a published end, saved events last an hour so they still show as a block of time.
const DEFAULT_LENGTH_MS = 60 * 60 * 1000;
const endOf = (event) =>
  validDate(event.end) && event.end > event.start
    ? event.end
    : new Date(event.start.getTime() + DEFAULT_LENGTH_MS);
const utc = (date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");

export function googleCalendarLink(event, origin) {
  if (!validDate(event.start)) return null;
  const url = new URL("https://calendar.google.com/calendar/render");
  url.search = new URLSearchParams({
    action: "TEMPLATE",
    text: event.name,
    dates: `${utc(event.start)}/${utc(endOf(event))}`,
    location: event.location ?? "",
    details: detailsFor(event, origin, "google").description,
  });
  return url.href;
}

const escapeText = (value) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|[\r\n]/g, "\\n")
    .replace(/[,;]/g, "\\$&");
const encoder = new TextEncoder();

function foldLine(line) {
  let result = "";
  let bytes = 0;
  for (const char of line) {
    const width = encoder.encode(char).length;
    if (bytes + width > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += width;
  }
  return result;
}

export function appleCalendarFile(event, origin) {
  if (!validDate(event.start)) return null;
  const { eventUrl, description } = detailsFor(event, origin, "apple");
  const uid = event.id ? `${event.id}@iuga.info` : crypto.randomUUID();
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IUGA//Events//EN",
    "BEGIN:VEVENT",
    `UID:${escapeText(uid)}`,
    `DTSTAMP:${utc(new Date())}`,
    `DTSTART:${utc(event.start)}`,
    `DTEND:${utc(endOf(event))}`,
    `SUMMARY:${escapeText(event.name)}`,
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    ...(description ? [`DESCRIPTION:${escapeText(description)}`] : []),
    ...(eventUrl ? [`URL:${eventUrl.href}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(foldLine)
    .join("\r\n");
}
