import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { EventExperience } from "../components/eventsCalendar/EventExperience";
import EventRsvp from "../components/eventsCalendar/EventRsvp";
import { EventRsvpProvider, useEventRsvp } from "../components/eventsCalendar/EventRsvpContext";
import { normalizeEvent } from "../utils/calendar/calendar";

function EventPageContent({ eventId }) {
  const { requestDetails, detailsFor, retryDetails } = useEventRsvp();
  const { status, details } = detailsFor(eventId);

  useEffect(() => { requestDetails(eventId); }, [eventId, requestDetails]);

  if (status === "loading") return <main className="page page--events"><p role="status">Loading event…</p></main>;
  if (status === "notFound" || status === "failed") {
    return (
      <main className="page page--events">
        <Link to="/events">Back to events</Link>
        <h1>{status === "notFound" ? "Event not found" : "Couldn’t load this event"}</h1>
        {status === "failed" && <button type="button" onClick={() => retryDetails(eventId)}>Try again</button>}
      </main>
    );
  }
  const event = normalizeEvent(details);
  return (
    <EventExperience event={event} details={details}>
      {event.start > new Date() ? <EventRsvp event={event} /> : <p>This event has started or ended.</p>}
    </EventExperience>
  );
}

export default function EventPage() {
  const { eventId } = useParams();
  return <EventRsvpProvider key={eventId}><EventPageContent eventId={eventId} /></EventRsvpProvider>;
}
