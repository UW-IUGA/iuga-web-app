/*
Purpose: One previous event's own page, with its recap and photos.
Authentication/Authorization Requirements: None.
Expected Request Information: The event's id in the path (/events/past/:id): its recap's id, or its
  published record's.
Expected Response Information: The event's name, date, place, hosts, story, and photos, which open in the
  photo viewer. An unknown id, or a list that cannot load, says so. A trail leads back to the page that lists the event.
*/

import { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { pastEvents as recaps, photoAlbums } from "../assets/data/PastEventsData";
import Breadcrumb from "../components/Breadcrumb";
import PastEventCover from "../components/PastEventCover";
import PastEventFacts from "../components/PastEventFacts";
import PastEventLightbox from "../components/PastEventLightbox";
import useEventList from "../hooks/useEventList";
import { normalizeEvent } from "../utils/calendar/calendar";
import { findPastEvent, joinPastEvents, pastEventWhen, PAST_EVENTS_PATH } from "../utils/pastEvents";

const EVENTS = { label: "Events", to: "/events" };
const PREVIOUS_EVENTS = { label: "Previous events", to: PAST_EVENTS_PATH };

// The Events page shows the photo albums itself; every other event is reached through the full list.
const parentsOf = (event) =>
    photoAlbums.some((album) => album.id === event?.id) ? [EVENTS] : [EVENTS, PREVIOUS_EVENTS];

function Recap({ event }) {
    const [openIndex, setOpenIndex] = useState(null);
    const closePhoto = useCallback(() => setOpenIndex(null), []);

    return (
        <article className="pastEventPage">
            <header className="pastEventPage__header">
                <h1 className="page__title">{event.name}</h1>
                <p className="pastEventPage__when">
                    {[pastEventWhen(event), event.location].filter(Boolean).join(" · ")}
                </p>
                <PastEventFacts event={event} />
                {event.host && (
                    <p className="pastEventPage__host">
                        Led by {event.host.name}, {event.host.position}
                    </p>
                )}
            </header>
            <p className="pastEventPage__summary">{event.summary}</p>
            {event.photos.length > 0 ? (
                <section aria-labelledby="past-event-photos">
                    <h2 id="past-event-photos" className="pastEventPage__photosTitle">
                        Photos
                    </h2>
                    <ul className="pastEventPage__photos">
                        {event.photos.map((photo, index) => (
                            <li key={photo.src}>
                                <button
                                    type="button"
                                    aria-label={`Open photo: ${photo.alt}`}
                                    onClick={() => setOpenIndex(index)}
                                >
                                    <img src={photo.thumbnail} alt="" loading="lazy" />
                                </button>
                            </li>
                        ))}
                    </ul>
                    <PastEventLightbox
                        event={event}
                        index={openIndex}
                        onIndexChange={setOpenIndex}
                        onClose={closePhoto}
                    />
                </section>
            ) : (
                <div className="pastEventPage__cover">
                    <PastEventCover event={event} isLarge />
                </div>
            )}
        </article>
    );
}

function PastEventPage() {
    const { id } = useParams();
    const { records, status, retry } = useEventList();
    const event = useMemo(
        () => findPastEvent(joinPastEvents(records.map(normalizeEvent), recaps, new Date()), id),
        [records, id],
    );

    let content;
    if (event) {
        content = <Recap event={event} key={event.id} />;
    } else if (status === "loading") {
        content = <p role="status">Loading event…</p>;
    } else if (status === "failed") {
        content = (
            <div className="pastEvents__note" role="alert">
                <p>We couldn&apos;t load this event. Please try again.</p>
                <button type="button" onClick={retry}>
                    Try again
                </button>
            </div>
        );
    } else {
        content = <h1 className="page__title">We couldn&apos;t find that event</h1>;
    }

    return (
        <div className="eventsCalendar eventsCalendar--page">
            <div className="page page--events">
                <Breadcrumb parents={parentsOf(event)} current={event?.name ?? "Event"} />
                {content}
            </div>
        </div>
    );
}

export default PastEventPage;
