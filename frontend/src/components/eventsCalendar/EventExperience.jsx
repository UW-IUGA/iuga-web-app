import { useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowLeft,
    faArrowRight,
    faCalendarDays,
    faLink,
    faLocationDot,
    faPeopleGroup,
} from "@fortawesome/free-solid-svg-icons";
import ContourCover from "../ContourCover";
import { formatEventDateTime } from "../../utils/calendar/calendar";
import { primaryCategory } from "../../utils/eventCategory";

const eventPath = (id) => `/events/${encodeURIComponent(id)}`;

function EventCover({ event }) {
    const category = primaryCategory({ eLabels: event.labels });
    return event.thumbnail ? (
        <img className="eventCover" src={event.thumbnail} alt="" />
    ) : (
        <ContourCover className="eventCover" eventId={event.id} category={category.className} />
    );
}

export function EventDiscovery({ events }) {
    const now = new Date();
    const upcoming = events.filter((event) => event.id && event.start > now)
        .sort((a, b) => a.start - b.start);
    const [showAll, setShowAll] = useState(false);

    if (!upcoming.length) return null;

    return (
        <section className="eventDiscovery" aria-labelledby="upcoming-events-title">
            <header className="eventDiscovery__header">
                <div>
                    <h2 id="upcoming-events-title">Coming up</h2>
                    <p>Find your next workshop, meetup, or campus event.</p>
                </div>
                <a className="eventDiscovery__calendar" href="#event-calendar">Jump to calendar</a>
            </header>
            <ul className="eventDiscovery__list" id="upcoming-event-list">
                {(showAll ? upcoming : upcoming.slice(0, 6)).map((event) => (
                    <li key={event.id}>
                        <Link className="eventTile" to={eventPath(event.id)}>
                            <EventCover event={event} />
                            <div className="eventTile__copy">
                                <time dateTime={event.start.toISOString()}>{formatEventDateTime(event)}</time>
                                <h3>{event.name}</h3>
                                {(event.organizers || event.location) && <p>{[event.organizers, event.location].filter(Boolean).join(" · ")}</p>}
                                {event.showParticipants && typeof event.participants === "number" && (
                                    <span className="eventTile__count">{event.participants} going</span>
                                )}
                            </div>
                            <FontAwesomeIcon className="eventTile__arrow" icon={faArrowRight} aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
            {upcoming.length > 6 && (
                <button
                    className="eventAction eventDiscovery__more"
                    type="button"
                    aria-expanded={showAll}
                    aria-controls="upcoming-event-list"
                    onClick={() => setShowAll((visible) => !visible)}
                >
                    {showAll ? "Show fewer events" : `Show all ${upcoming.length} upcoming events`}
                </button>
            )}
        </section>
    );
}

function ShareEvent({ event }) {
    const [status, setStatus] = useState("idle");
    const url = new URL(eventPath(event.id), window.location.origin).href;

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(url);
            setStatus("copied");
        } catch {
            setStatus("manual");
        }
    };

    return (
        <div className="eventExperience__share">
            <button className="eventAction" type="button" onClick={copyLink}>
                <FontAwesomeIcon icon={faLink} aria-hidden="true" />
                Share event
            </button>
            <span role="status">{status === "copied" ? "Event link copied." : ""}</span>
            {status === "manual" && (
                <label className="eventExperience__copy">
                    Copy this event link
                    <input type="url" value={url} readOnly onFocus={(e) => e.target.select()} />
                </label>
            )}
        </div>
    );
}

function AttendeeAvatar({ attendee }) {
    const [imageFailed, setImageFailed] = useState(false);
    const initials = attendee.name.trim().split(/\s+/).slice(0, 2).map((name) => Array.from(name)[0]).join("");
    return (
        <span className="eventAvatar" aria-hidden="true">
            {attendee.avatarUrl && !imageFailed ? (
                <img src={attendee.avatarUrl} alt="" loading="lazy" onError={() => setImageFailed(true)} />
            ) : (
                initials
            )}
        </span>
    );
}

function EventAttendance({ details }) {
    if (details?.showParticipants === false || typeof details?.participants !== "number") return null;
    const attendees = Array.isArray(details.publicAttendees) ? details.publicAttendees : [];

    return (
        <section className="eventAttendance" aria-labelledby="event-attendance-title">
            <div className="eventAttendance__overview">
                {attendees.length > 0 && (
                    <div className="eventAttendance__stack">
                        {attendees.slice(0, 4).map((attendee, index) => (
                            <AttendeeAvatar key={index} attendee={attendee} />
                        ))}
                    </div>
                )}
                <h2 id="event-attendance-title" aria-live="polite">{details.participants} going</h2>
            </div>
            {attendees.length > 0 ? (
                <details className="eventAttendance__roster">
                    <summary>View public attendees</summary>
                    <p>Only people who chose to appear are listed.</p>
                    <ul>
                        {attendees.map((attendee, index) => (
                            <li key={index}><AttendeeAvatar attendee={attendee} />{attendee.name}</li>
                        ))}
                    </ul>
                </details>
            ) : (
                <p>{details.participants === 0 ? "No one has signed up yet." : "No attendees have chosen to appear publicly."}</p>
            )}
        </section>
    );
}

export function EventExperience({ event, details, children }) {
    if (!event) return null;

    return (
        <main className="eventExperience eventsCalendar">
            <Link className="eventExperience__back" to="/events">
                <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" /> All events
            </Link>
            <article className="eventExperience__layout">
                <header className="eventExperience__header">
                    <p className="eventExperience__category">{event.labels?.[0] || "Campus event"}</p>
                    <h1>{event.name}</h1>
                    {event.organizers && <p className="eventExperience__host">Hosted by <strong>{event.organizers}</strong></p>}
                    <dl className="eventExperience__facts">
                        <div>
                            <dt><FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" /><span className="eventExperience__sr">When</span></dt>
                            <dd><time dateTime={event.start.toISOString()}>{formatEventDateTime(event)}</time></dd>
                        </div>
                        {event.location && (
                            <div>
                                <dt><FontAwesomeIcon icon={faLocationDot} aria-hidden="true" /><span className="eventExperience__sr">Where</span></dt>
                                <dd>{event.location}</dd>
                            </div>
                        )}
                        <div>
                            <dt><FontAwesomeIcon icon={faPeopleGroup} aria-hidden="true" /><span className="eventExperience__sr">Eligibility</span></dt>
                            <dd>{details?.eEligibility || "Attendance eligibility not specified"}</dd>
                        </div>
                    </dl>
                </header>
                <div className="eventExperience__visual">
                    <EventCover event={event} />
                </div>
                <div className="eventExperience__body">
                    <section className="eventExperience__registration" aria-labelledby="event-registration-title">
                        <h2 id="event-registration-title">Registration</h2>
                        {children}
                    </section>
                    <EventAttendance details={details} />
                    {event.description && (
                        <section className="eventExperience__about">
                            <h2>About this event</h2>
                            <p>{event.description}</p>
                        </section>
                    )}
                    <ShareEvent event={event} />
                </div>
            </article>
        </main>
    );
}
