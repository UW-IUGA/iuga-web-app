function detailsFor(event, origin) {
  const eventUrl = event.id ? new URL("/events", origin) : null;
  eventUrl?.searchParams.set("event", event.id);
  return {
    eventUrl,
    description: [event.description, eventUrl && `IUGA event: ${eventUrl}`]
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
    details: detailsFor(event, origin).description,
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
  const { eventUrl, description } = detailsFor(event, origin);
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
