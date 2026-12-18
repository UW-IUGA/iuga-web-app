import { colorForLabels, formatEventDateTime } from "../../utils/calendar/calendar";
import { primaryCategory } from "../../utils/eventCategory";
import { Link } from "react-router-dom";
import { eventOrganizers } from "../../utils/eventOrganizer";
import ContourCover from "../ContourCover";
import EventRsvp from "./EventRsvp";

// Displays an event's details, including optional location, organizer, photo,
// and sign-up link, in day overlays and popovers.
function EventDetail({ event, headingLevel = 3 }) {
    const Heading = `h${headingLevel}`;
    const organizers = eventOrganizers(event.organizers);

    return (
        <article className="detail">
            <div className="detail__accent" style={{ backgroundColor: colorForLabels(event.labels) }} />

            <div className="detail__body">
                {event.thumbnail ? (
                    <img className="detail__photo" src={event.thumbnail} alt="" loading="lazy" />
                ) : (
                    <ContourCover
                        className="detail__cover"
                        eventId={event.id}
                        category={primaryCategory({ eLabels: event.labels }).className}
                    />
                )}

                <div className="detail__labels">
                    {event.labels.map((label) => (
                        <span key={label} className="detail__chip" style={{ backgroundColor: colorForLabels([label]) }}>
                            {label}
                        </span>
                    ))}
                </div>

                <Heading className="detail__name">{event.name}</Heading>
                <p className="detail__when">{formatEventDateTime(event)}</p>

                {event.description && <p className="detail__description">{event.description}</p>}

                <dl className="detail__meta">
                    {event.location && (
                        <div className="detail__pair">
                            <dt>Location</dt>
                            <dd>{event.location}</dd>
                        </div>
                    )}

                    {organizers.length > 0 && (
                        <div className="detail__pair">
                            <dt>Organizers</dt>
                            <dd>
                                <ul className="detail__organizers">
                                    {organizers.map(({ name, profile }, index) => (
                                        <li key={`${index}-${name}`}>
                                            {profile ? (
                                                <Link className="detail__organizer" to={profile.href}>
                                                    {profile.logo && (
                                                        <img
                                                            className={`detail__organizerLogo${profile.wordmark ? " detail__organizerLogo--wordmark" : ""}`}
                                                            src={profile.logo}
                                                            alt=""
                                                        />
                                                    )}
                                                    {profile.label}
                                                </Link>
                                            ) : (
                                                name
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </dd>
                        </div>
                    )}
                </dl>

                <EventRsvp event={event} />
            </div>
        </article>
    );
}

export default EventDetail;
