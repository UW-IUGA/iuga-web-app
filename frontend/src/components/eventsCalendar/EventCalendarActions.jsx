import {
  appleCalendarFile,
  googleCalendarLink,
} from "../../utils/calendar/eventExport";

export default function EventCalendarActions({ event }) {
  const origin = window.location.origin;
  const file = appleCalendarFile(event, origin);
  if (!file) return null;
  const googleUrl = googleCalendarLink(event, origin);

  return (
    <details className="detail__calendar">
      <summary>Add to calendar</summary>
      <ul>
        <li>
          <a href={googleUrl} target="_blank" rel="noreferrer">
            Google Calendar
          </a>
        </li>
        <li>
          <a
            href={`data:text/calendar;charset=utf-8,${encodeURIComponent(file)}`}
            download="iuga-event.ics"
          >
            Apple Calendar (.ics)
          </a>
        </li>
      </ul>
    </details>
  );
}
