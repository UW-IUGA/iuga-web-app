/*
Purpose: The homepage hero's photos: one slide per past IUGA event, newest first, moving on
         by itself, each showing the event's cover with its name, date, time, and place, and its host
         in the top-right corner.

Expected Request Information: None. Events come from PastEventsData, the same list the
  Events page shows under "Previous events".

Expected Response Information:
- A PhotoFrame whose photos are the events' covers, with no arrows. A click on the photo
  goes to the next event; a swipe moves either way. A progress bar per event shows the rotation.
- The rotation holds while the hero is off screen, hovered, focused, or showing an event's
  photos, and does not run at all for visitors who prefer reduced motion.
- The gallery icon opens the shown event's photos; stepping past either end moves to
  the neighboring event, with the count reset to that event's photos.
*/

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faImages } from "@fortawesome/free-solid-svg-icons";
import { useCallback, useRef, useState } from "react";
import { pastEventDetails, pastEvents } from "../assets/data/PastEventsData";
import useAutoAdvance from "../hooks/useAutoAdvance";
import useOnScreen from "../hooks/useOnScreen";
import HostBadge from "./HostBadge";
import PhotoFrame from "./PhotoFrame";
import PhotoLightbox from "./PhotoLightbox";
import ProgressSteps from "./ProgressSteps";

const SLIDE_MS = 3500;
const covers = pastEvents.map((event) => event.photos[0]);

function HeroCarousel() {
  const rootRef = useRef(null);
  const onScreen = useOnScreen(rootRef);
  // Which photo of the shown event is open in the viewer, or null while it is closed.
  const [openPhoto, setOpenPhoto] = useState(null);
  const closePhoto = useCallback(() => setOpenPhoto(null), []);

  const { index, goTo, running, autoplay, holdProps } = useAutoAdvance(
    pastEvents.length,
    {
      intervalMs: SLIDE_MS,
      playing: onScreen && openPhoto === null,
    },
  );
  const event = pastEvents[index];

  const stepGallery = (direction) => {
    const nextPhoto = openPhoto + direction;
    if (nextPhoto >= 0 && nextPhoto < event.photos.length) {
      setOpenPhoto(nextPhoto);
      return;
    }

    const nextEvent =
      (index + direction + pastEvents.length) % pastEvents.length;
    goTo(nextEvent);
    setOpenPhoto(direction === 1 ? 0 : pastEvents[nextEvent].photos.length - 1);
  };

  return (
    <section
      ref={rootRef}
      className="heroCarousel"
      aria-roledescription="carousel"
      aria-label="Recent IUGA events"
      {...holdProps}
    >
      <PhotoFrame
        className="heroCarousel__frame"
        photos={covers}
        index={index}
        onIndexChange={goTo}
        eyebrow={pastEventDetails(event)}
        title={event.name}
        corner={event.host && <HostBadge host={event.host} onPhoto />}
        showCount={false}
        announce={!running}
        showArrows={false}
        footer={
          <div className="heroCarousel__footer">
            <ProgressSteps
              className="heroCarousel__steps"
              count={pastEvents.length}
              index={index}
              durationMs={SLIDE_MS}
              running={running}
              animated={autoplay}
            />
            <button
              className="heroCarousel__gallery"
              type="button"
              aria-label={`View photos from ${event.name}`}
              aria-haspopup="dialog"
              onClick={() => setOpenPhoto(0)}
            >
              <FontAwesomeIcon icon={faImages} aria-hidden="true" />
            </button>
          </div>
        }
      />
      <PhotoLightbox
        photos={event.photos}
        index={openPhoto}
        title={event.name}
        eyebrow={pastEventDetails(event)}
        onStep={stepGallery}
        onClose={closePhoto}
      />
    </section>
  );
}

export default HeroCarousel;
