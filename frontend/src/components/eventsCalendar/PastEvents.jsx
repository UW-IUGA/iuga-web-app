/*
Purpose: Show what IUGA events are like, through the photo albums IUGA chose.

Expected Request Information:
- None. The albums and their order come from photoAlbums in PastEventsData.

Expected Response Information:
- The section under the calendar: a wall of album photos that open each event's page, a link to every
  previous event, and a way for organizations to email IUGA.
*/

import { Link } from "react-router-dom";
import { photoAlbums } from "../../assets/data/PastEventsData";
import { pastEventPath, PAST_EVENTS_PATH } from "../../utils/pastEvents";
import { formatMonthYear } from "../../utils/calendar/calendar";
import EmailContactDialog from "../EmailContactDialog";

const COLLABORATION_DRAFT = {
    recipient: "iuga@uw.edu",
    subject: "Collaborating with IUGA",
    body: "Hi IUGA,\n\nI'm with [organization], and we'd like to talk about an event for Informatics students.\n\nWhat we have in mind:\nWhen we're hoping to hold it:\n\nThank you,\n[name]",
};

function PastEvents() {
    return (
        <section className="pastEvents" aria-labelledby="past-events-heading">
            <h2 id="past-events-heading" className="pastEvents__title">
                What our events are like
            </h2>
            <p className="pastEvents__lead">
                Thinking about coming to one? Open an album and take a look around.
            </p>
            <ul className="photoWall">
                {photoAlbums.map((event) => (
                    <li key={event.id}>
                        <Link to={pastEventPath(event)}>
                            <img src={event.photos[0].src} alt="" loading="lazy" />
                            <span className="photoWall__caption">
                                <strong>{event.name}</strong>
                                <span>{formatMonthYear(event.start)}</span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
            <Link className="pastEvents__browse" to={PAST_EVENTS_PATH}>
                Browse previous events
            </Link>
            <div className="pastEvents__collaborate">
                <p>Interested in collaborating with IUGA?</p>
                <EmailContactDialog
                    draft={COLLABORATION_DRAFT}
                    contextLabel="Collaborate"
                    title="Collaborate with IUGA"
                    triggerLabel="Email us"
                    triggerClassName="pastEvents__email"
                />
            </div>
        </section>
    );
}

export default PastEvents;
