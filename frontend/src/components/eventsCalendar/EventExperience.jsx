import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faArrowLeft,
    faArrowRight,
    faArrowUpRightFromSquare,
    faCalendarDays,
    faLink,
    faLocationDot,
    faPeopleGroup,
    faUserGroup,
    faXmark,
} from "@fortawesome/free-solid-svg-icons";
import ContourCover from "../ContourCover";
import { useModalDialog } from "../../hooks/useModalDialog";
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
                                    <span className="eventTile__count">
                                        <FontAwesomeIcon icon={faUserGroup} aria-hidden="true" />
                                        {event.participants ? `${event.participants} going` : "Be the first to RSVP"}
                                    </span>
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

function ShareEvent({ event, label = "Share event" }) {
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
                {label}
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
    const tone = Array.from(attendee.name).reduce((sum, letter) => sum + letter.codePointAt(0), 0) % 4;
    return (
        <span className="eventAvatar" data-tone={tone} aria-hidden="true">
            {attendee.avatarUrl && !imageFailed ? (
                <img src={attendee.avatarUrl} alt="" loading="lazy" onError={() => setImageFailed(true)} />
            ) : (
                initials
            )}
        </span>
    );
}

function EventAttendance({ details, showEmptyInvitation }) {
    const participants = details?.participants;
    const registered = details?.hasRSVPd === true;
    const countRef = useRef(null);
    const previous = useRef({ participants, registered });
    const [isRosterOpen, setIsRosterOpen] = useState(false);
    const rosterTitleId = useId();
    const { dialogProps, close } = useModalDialog(isRosterOpen, () => setIsRosterOpen(false));
    const attendees = Array.isArray(details?.publicAttendees) ? details.publicAttendees : [];

    useEffect(() => {
        const last = previous.current;
        previous.current = { participants, registered };
        if (!registered || last.registered || participants <= last.participants ||
            window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;

        const animation = countRef.current?.animate?.(
            [{ transform: "scale(1)" }, { transform: "scale(1.13)", offset: 0.4 }, { transform: "scale(1)" }],
            { duration: 320, easing: "ease-out" },
        );
        return () => animation?.cancel();
    }, [participants, registered]);

    if (details?.showParticipants === false || typeof participants !== "number") return null;

    const count = <strong aria-live="polite" ref={countRef} className="eventAttendance__count">{participants} going</strong>;

    if (!attendees.length) {
        return (
            <div className="eventAttendance eventAttendance__overview">
                <span className="eventAttendance__people" aria-hidden="true"><FontAwesomeIcon icon={faUserGroup} /></span>
                <div className="eventAttendance__copy">
                    {count}
                    <span>{participants === 0
                        ? (showEmptyInvitation ? "Be the first to RSVP" : "No RSVPs were recorded")
                        : "No public names to show"}</span>
                </div>
            </div>
        );
    }

    const firstNames = attendees.slice(0, 2).map(({ name }) => name.trim().split(/\s+/)[0]);
    const remainingPublic = attendees.length - firstNames.length;

    return (
        <div className="eventAttendance">
            <button className="eventAttendance__overview eventAttendance__trigger" type="button" aria-haspopup="dialog" onClick={() => setIsRosterOpen(true)}>
                <span className="eventAttendance__stack">
                    {attendees.slice(0, 3).map((attendee, index) => (
                        <AttendeeAvatar key={`${attendee.name}-${index}`} attendee={attendee} />
                    ))}
                </span>
                <span className="eventAttendance__copy">
                    {count}
                    <span>{firstNames.join(", ")}{remainingPublic > 0 && ` + ${remainingPublic} more`}</span>
                </span>
                <FontAwesomeIcon className="eventAttendance__arrow" icon={faArrowUpRightFromSquare} aria-hidden="true" />
                <span className="eventExperience__sr">View public attendees</span>
            </button>
            <dialog className="eventAttendance__dialog" aria-labelledby={rosterTitleId} {...dialogProps}>
                <div className="eventAttendance__sheet">
                    <header className="eventAttendance__header">
                        <div>
                            <h2 id={rosterTitleId}>Who&apos;s going?</h2>
                            <p>{attendees.length} of {participants} attendees chose to share their names.</p>
                        </div>
                        <button className="eventAttendance__close" type="button" onClick={close} aria-label="Close attendee list">
                            <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                        </button>
                    </header>
                    <ul className="eventAttendance__roster">
                        {attendees.map((attendee, index) => (
                            <li key={`${attendee.name}-${index}`}><AttendeeAvatar attendee={attendee} />{attendee.name}</li>
                        ))}
                    </ul>
                </div>
            </dialog>
        </div>
    );
}

export function EventExperience({ event, details, children }) {
    if (!event) return null;
    const category = primaryCategory({ eLabels: event.labels });
    const upcoming = event.start > new Date();
    const attending = upcoming && details?.hasRSVPd === true;

    return (
        <main className="eventExperience eventsCalendar" data-event-category={category.className}>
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
                        <EventAttendance details={details} showEmptyInvitation={upcoming} />
                        {children}
                        {attending && <ShareEvent event={event} label="Invite a friend" />}
                    </section>
                    {event.description && (
                        <section className="eventExperience__about">
                            <h2>About this event</h2>
                            <p>{event.description}</p>
                        </section>
                    )}
                    {!attending && <ShareEvent event={event} />}
                </div>
            </article>
        </main>
    );
}
