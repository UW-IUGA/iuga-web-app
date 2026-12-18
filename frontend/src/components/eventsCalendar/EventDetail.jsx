import { useEffect } from "react";
import { colorForLabels, formatEventDateTime } from "../../utils/calendar/calendar";
import { resources } from "../../assets/data/ResourcesData";
import { resourceTags } from "../../assets/data/Enum";
import { primaryCategory } from "../../utils/eventCategory";
import ContourCover from "../ContourCover";
import { ResourceIcon } from "../ResourceCard";
import EventRsvp from "./EventRsvp";
import { useEventRsvp } from "./EventRsvpContext";

const normalizeWords = (value) =>
    value
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

const organizations = [
    {
        resource: { rName: "IUGA", rImage: "/iuga-logo.png", rImageInset: true },
        aliases: ["iuga", "informatics undergraduate association"],
    },
    ...resources[resourceTags.COMMUNITY]
        .filter(({ rImage }) => rImage)
        .map((resource) => ({
            resource,
            aliases: [...resource.rName.split(/[()]/), ...(resource.rAliases ?? [])]
                .map(normalizeWords)
                .filter(Boolean),
        })),
];

// Displays an event's details, including optional location, organizer, attendance,
// photo, and RSVP, in day overlays and popovers.
function EventDetail({ event: listEvent, headingLevel = 3 }) {
    const Heading = `h${headingLevel}`;
    // Null outside EventRsvpProvider, where there is no RSVP to show and no details to load.
    const rsvp = useEventRsvp();
    const requestDetails = rsvp?.requestDetails;

    useEffect(() => {
        requestDetails?.(listEvent.id);
    }, [requestDetails, listEvent.id]);

    // The list leaves out attendance; fill it in once the details have loaded.
    const loaded = rsvp?.detailsFor(listEvent.id).details;
    const event = loaded
        ? {
              ...listEvent,
              participants: typeof loaded.participants === "number" ? loaded.participants : null,
              showParticipants: loaded.showParticipants ?? false,
          }
        : listEvent;

    const organizerText = ` ${normalizeWords(event.organizers ?? "")} `;
    const titleText = ` ${normalizeWords(event.name)} `;
    const logos = organizations.filter(({ aliases }) =>
        aliases.some((alias) => organizerText.includes(` ${alias} `) || titleText.includes(` ${alias} `)),
    );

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

                <div className="detail__meta">
                    <dl className="detail__facts">
                    {event.location && (
                        <div className="detail__pair">
                            <dt>Location</dt>
                            <dd>{event.location}</dd>
                            </div>
                        )}

                        {event.organizers && (
                            <div className="detail__pair">
                                <dt>Organizers</dt>
                                <dd>{event.organizers}</dd>
                            </div>
                        )}

                        {event.showParticipants && event.participants !== null && (
                            <div className="detail__pair">
                                <dt>Attending</dt>
                                <dd>{event.participants}</dd>
                            </div>
                        )}
                    </dl>
                    {logos.length > 0 && (
                        <div className="detail__logos">
                            {logos.map(({ resource }) => (
                                <ResourceIcon
                                    key={resource.rName}
                                    resource={resource}
                                    noFill={resource.rName === "IUGA"}
                                />
                            ))}
                        </div>
                    )}
                        </div>

                {rsvp && <EventRsvp event={event} />}
            </div>
        </article>
    );
}

export default EventDetail;
