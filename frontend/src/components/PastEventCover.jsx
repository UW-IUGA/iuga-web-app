/*
Purpose: Show a previous event's picture: its first photo, else its published image, else a contour drawing.

Expected Request Information:
- event: a previous event from utils/pastEvents.

Expected Response Information:
- A decorative picture the parent sizes. An image that cannot load becomes the contour drawing.
*/

import { useState } from "react";
import ContourCover from "./ContourCover";

function PastEventCover({ event }) {
    const [hasFailed, setHasFailed] = useState(false);
    const [photo] = event.photos;
    const src = photo?.thumbnail ?? event.thumbnail;

    if (!src || hasFailed) {
        const category = (event.labels[0] ?? "Academic").toLowerCase();
        return <ContourCover className="pastEventCover" eventId={event.id} category={category} />;
    }

    return (
        <img
            className="pastEventCover"
            src={src}
            alt=""
            loading="lazy"
            onError={() => setHasFailed(true)}
        />
    );
}

export default PastEventCover;
