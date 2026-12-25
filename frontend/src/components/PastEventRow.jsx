/*
Purpose: Show one previous event as a compact row that opens its page.

Expected Request Information:
- event: a previous event from utils/pastEvents.
- linkRef: optional ref to the row's link, for moving focus to it.

Expected Response Information:
- A small cover, the name, when and where, and the event's facts. The whole row opens the event's page.
*/

import { Link } from "react-router-dom";
import { pastEventPath, pastEventWhen } from "../utils/pastEvents";
import PastEventCover from "./PastEventCover";
import PastEventFacts from "./PastEventFacts";

function PastEventRow({ event, linkRef }) {
    return (
        <article className="pastEventRow">
            <div className="pastEventRow__cover">
                <PastEventCover event={event} />
            </div>
            <div className="pastEventRow__body">
                <h3 className="pastEventRow__name">
                    <Link ref={linkRef} to={pastEventPath(event)}>
                        {event.name}
                    </Link>
                </h3>
                <p className="pastEventRow__when">
                    {[pastEventWhen(event), event.location].filter(Boolean).join(" · ")}
                </p>
                <PastEventFacts event={event} photoCount={event.photos.length} />
            </div>
        </article>
    );
}

export default PastEventRow;
