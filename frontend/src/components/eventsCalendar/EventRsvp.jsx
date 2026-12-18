import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";
import { altLinkAction } from "../../utils/eventLink";

// What a visitor can do about attending, in the event's popup or day panel:
// follow the event's own sign-up link, until the event starts.
function EventRsvp({ event }) {
  const hasNotStarted = event.start > new Date();
  const signUpLink = event.link;
  if (!hasNotStarted || !signUpLink) return null;

  return (
    <div className="eventRsvp">
      <a
        className="eventRsvp__button"
        href={signUpLink.url}
        target="_blank"
        rel="noreferrer"
      >
        {altLinkAction(signUpLink)}
        <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </div>
  );
}

export default EventRsvp;
