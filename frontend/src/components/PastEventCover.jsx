/*
Purpose: Show a previous event's picture: its first photo, else its published image, else a contour drawing.

Expected Request Information:
- event: a previous event from utils/pastEvents.
- isLarge: true where high-density screens need the full-size photo.

Expected Response Information:
- A decorative picture the parent sizes. An image that cannot load becomes the contour drawing.
*/

import { useState } from "react";
import ContourCover from "./ContourCover";

function PastEventCover({ event, isLarge = false }) {
    const [hasFailed, setHasFailed] = useState(false);
    const [photo] = event.photos;
    const src = photo?.thumbnail ?? photo?.src ?? event.thumbnail;

    if (!src || hasFailed) {
        const category = (event.labels[0] ?? "Academic").toLowerCase();
        return <ContourCover className="pastEventCover" eventId={event.id} category={category} />;
    }

    const srcSet = isLarge && photo?.thumbnail ? `${photo.thumbnail} 1x, ${photo.src} 2x` : undefined;
    return (
        <img
            className="pastEventCover"
            src={src}
            srcSet={srcSet}
            alt=""
            loading="lazy"
            onError={() => setHasFailed(true)}
        />
    );
}

export default PastEventCover;
