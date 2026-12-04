/*
Purpose: Show one photo from a set at full size in a pop-up viewer, with controls to move through the set.

Expected Request Information:
- photos: array of { src, alt, thumbnail }. thumbnail is a smaller copy of the same photo,
  required; it fills the frame behind the photo, so it should be the copy already shown on the page.
- index: position of the photo to show, or null to keep the viewer closed.
- title: name shown over the photo; also labels the dialog.
- eyebrow: optional short line shown above the title.
- onIndexChange: called with the position of the photo to show next.
- onClose: called when the visitor closes the viewer.

Expected Response Information:
- A modal dialog holding one PhotoFrame, sized from the viewport alone, with the position
  count shown. Everything PhotoFrame does (blurred fill, arrows, swipe, a click on either
  half, crossfade, loading ahead) works here.
- The arrow keys also move forward or back. Escape, the close button, and a click outside
  the frame close it.
*/

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { useModalDialog } from "../hooks/useModalDialog";
import PhotoFrame from "./PhotoFrame";

function PhotoLightbox({ photos = [], index = null, title, eyebrow, onIndexChange, onClose }) {
    const photo = index === null ? null : photos[index];
    const { dialogProps, close } = useModalDialog(Boolean(photo), onClose);

    const handleKeyDown = (keyEvent) => {
        if (!photo) return;
        const step = { ArrowRight: 1, ArrowLeft: -1 }[keyEvent.key];
        if (step) onIndexChange((index + step + photos.length) % photos.length);
    };

    return (
        <dialog
            className="photoLightbox"
            aria-label={title ? `${title} photos` : "Photos"}
            onKeyDown={handleKeyDown}
            {...dialogProps}
        >
            {photo && (
                <PhotoFrame
                    className="photoLightbox__frame"
                    photos={photos}
                    index={index}
                    onIndexChange={onIndexChange}
                    eyebrow={eyebrow}
                    title={title}
                >
                    <button
                        className="photoFrame__control photoLightbox__close"
                        type="button"
                        aria-label="Close photos"
                        onClick={close}
                    >
                        <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                    </button>
                </PhotoFrame>
            )}
        </dialog>
    );
}

export default PhotoLightbox;
