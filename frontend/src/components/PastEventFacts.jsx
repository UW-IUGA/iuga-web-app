/*
Purpose: List who held a previous event and what kind it was.

Expected Request Information:
- event: a previous event from utils/pastEvents.
- photoCount: optional. When above zero, how many photos the event has.

Expected Response Information:
- One wrapping line: hosts, any guests, categories with their calendar colour, and the photo count.
*/

import { colorForLabels } from "../utils/calendar/calendar";

function PastEventFacts({ event, photoCount = 0 }) {
    return (
        <p className="pastEventFacts">
            {event.organizers && <span>Hosted by {event.organizers}</span>}
            {event.guests && <span>With {event.guests.join(", ")}</span>}
            {event.labels.map((label) => (
                <span className="pastEventFacts__category" key={label}>
                    <span
                        className="pastEventFacts__color"
                        aria-hidden="true"
                        style={{ "--category-color": colorForLabels([label]) }}
                    />
                    {label}
                </span>
            ))}
            {photoCount > 0 && <span>{photoCount === 1 ? "1 photo" : `${photoCount} photos`}</span>}
        </p>
    );
}

export default PastEventFacts;
