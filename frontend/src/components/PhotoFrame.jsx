/*
Purpose: Show one photo from a set in a fixed-size frame, with controls to move through the set.
         The inside of the photo viewer, usable on its own outside a pop-up.

Expected Request Information:
- photos: array of { src, alt, thumbnail }. thumbnail is a smaller copy of the same photo;
  it fills the frame behind the photo, so it should be the copy already shown on the page.
- index: position of the photo to show.
- onIndexChange: called with the position of the photo to show next.
- onStep: optional override for navigation, called with -1 or 1 instead of onIndexChange.
- eyebrow, title: the short line and the name drawn over the bottom of the photo.
- corner: optional, drawn in the top-right corner; it changes with the photo, like the title.
- footer: optional, drawn at the bottom of the caption; it stays put as photos change.
- showCount: when true, "2 / 9" sits at the top. When false, the position is read only by
  assistive technology.
- announce: when false, a change of photo is not announced; turn it off while the set
  moves on its own, so a screen reader is not interrupted every few seconds.
- showArrows: when false, the arrow buttons are left out, and a click anywhere on the photo
  goes forward, since nothing on screen says the left half goes back. A swipe still moves
  either way.
- labels: { previous, next } for the arrow buttons; defaults to "Previous photo" and "Next photo".
- className: optional, for the caller's size, corners, and type.
- children: extra controls drawn over the frame, such as a close button.

Expected Response Information:
- A frame whose size never depends on the photo, so nothing moves while photos load or change.
  The photo sits over a blurred copy of itself, so any proportion fills the frame.
- The arrow buttons, a click on the right or left half of the photo (any click goes forward
  without arrows), and a swipe left or right on a touch screen move forward or back,
  wrapping around the set. Photos crossfade.
- The photos either side of the one shown are downloaded in the background, so moving to them
  shows them at once instead of waiting on the download.
*/

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowRight } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useRef, useState } from "react";
import useSwipeStep from "../hooks/useSwipeStep";

// Start downloading the photos either side of the one shown, wrapping around
// the set as the arrows do, so the next move finds its photo already here.
function useLoadPhotosEitherSide(photos, index) {
  useEffect(() => {
    if (photos.length < 2) return;
    const photosEitherSide = new Set([
      (index - 1 + photos.length) % photos.length,
      (index + 1) % photos.length,
    ]);
    for (const position of photosEitherSide) {
      const image = new Image();
      image.src = photos[position].src;
      // A photo that fails here fails again, visibly, if the visitor moves to it.
      image.decode?.().catch(() => {});
    }
  }, [photos, index]);
}

// Photos already shown stay in the frame, hidden, so the next change can fade
// from the old photo to the new one without downloading either again.
function useShownPhotos(photos, index) {
  const [shown, setShown] = useState(() => new Set());
  const src = photos[index]?.src;
  useEffect(() => {
    if (src)
      setShown((current) =>
        current.has(src) ? current : new Set(current).add(src),
      );
  }, [src]);
  return (photo, position) => position === index || shown.has(photo.src);
}

const defaultLabels = { previous: "Previous photo", next: "Next photo" };

function PhotoFrame({
  photos,
  index,
  onIndexChange,
  onStep,
  eyebrow,
  title,
  corner,
  footer,
  showCount = true,
  showArrows = true,
  announce = true,
  labels = defaultLabels,
  className = "",
  children,
}) {
  const isInFrame = useShownPhotos(photos, index);
  useLoadPhotosEitherSide(photos, index);

  const step =
    onStep ??
    ((direction) =>
      onIndexChange((index + direction + photos.length) % photos.length));

  // A swipe may start anywhere on the frame, including over the caption.
  const frameRef = useRef(null);
  useSwipeStep(frameRef, step, true);

  // With arrows, clicking the photo's right half goes forward and its left half
  // goes back, as the arrows beside them show. Without arrows, a click goes forward.
  const handlePhotoClick = (clickEvent) => {
    if (!showArrows) return step(1);
    const { left, width } = clickEvent.currentTarget.getBoundingClientRect();
    step(clickEvent.clientX - left < width / 2 ? -1 : 1);
  };

  const position = `${index + 1} / ${photos.length}`;

  return (
    <figure ref={frameRef} className={`photoFrame ${className}`.trim()}>
      <div className="photoFrame__stage" onClick={handlePhotoClick}>
        {photos.map(
          (photo, photoPosition) =>
            isInFrame(photo, photoPosition) && (
              <div
                key={`${photoPosition}-${photo.src}`}
                className={`photoFrame__slide${photoPosition === index ? " isActive" : ""}`}
              >
                {/* A blurred copy of the photo fills the frame behind it. It is decoration, so assistive technology skips it. */}
                <img
                  className="photoFrame__backdrop"
                  src={photo.thumbnail ?? photo.src}
                  alt=""
                  aria-hidden="true"
                />
                <img
                  className="photoFrame__photo"
                  src={photo.src}
                  alt={photoPosition === index ? photo.alt : ""}
                  aria-hidden={photoPosition === index ? undefined : "true"}
                />
              </div>
            ),
        )}
      </div>
      <span
        className={showCount ? "photoFrame__count" : "sr-only"}
        aria-live={announce ? "polite" : "off"}
      >
        {position}
      </span>
      {corner && (
        // Keyed by photo, so it fades in with each new photo.
        <div key={index} className="photoFrame__corner">
          {corner}
        </div>
      )}
      <figcaption className="photoFrame__caption">
        {/* Keyed by photo, so the text fades in with each new photo. */}
        <div key={index} className="photoFrame__text">
          {eyebrow && <span className="photoFrame__eyebrow">{eyebrow}</span>}
          {title && <strong className="photoFrame__title">{title}</strong>}
        </div>
        {footer}
      </figcaption>
      {children}
      {showArrows && (
        <>
          <button
            className="photoFrame__control photoFrame__previous"
            type="button"
            aria-label={labels.previous}
            onClick={() => step(-1)}
          >
            <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
          </button>
          <button
            className="photoFrame__control photoFrame__next"
            type="button"
            aria-label={labels.next}
            onClick={() => step(1)}
          >
            <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
          </button>
        </>
      )}
    </figure>
  );
}

export default PhotoFrame;
