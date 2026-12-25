/*
Purpose: Open a previous event's photos in the site's photo viewer.

Expected Request Information:
- event: a previous event from utils/pastEvents.
- index: position of the photo to show, or null to keep the viewer closed.
- onIndexChange, onClose: as PhotoLightbox.
*/

import { createPortal } from "react-dom";
import { pastEventWhen } from "../utils/pastEvents";
import PhotoLightbox from "./PhotoLightbox";

function PastEventLightbox({ event, index, onIndexChange, onClose }) {
    // Outside the calendar's scope, whose element resets would undo the viewer's own layout.
    return createPortal(
        <div className="pastEventsLightbox">
            <PhotoLightbox
                photos={event.photos}
                index={index}
                title={event.name}
                eyebrow={[pastEventWhen(event), event.location].filter(Boolean).join(" · ")}
                onIndexChange={onIndexChange}
                onClose={onClose}
            />
        </div>,
        document.body,
    );
}

export default PastEventLightbox;
