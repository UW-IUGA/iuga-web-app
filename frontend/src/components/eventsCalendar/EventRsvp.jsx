import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowUpRightFromSquare,
  faCheck,
} from "@fortawesome/free-solid-svg-icons";
import { useEffect, useId, useRef, useState } from "react";
import { useAuthContext } from "../../context/AuthContext";
import { isPreviewEvent } from "./eventAttendance";
import { altLinkAction } from "../../utils/eventLink";
import { useEventRsvp } from "./EventRsvpContext";

function externalRegistration(link) {
  try {
    const protocol = new URL(link?.url).protocol;
    return protocol === "https:" || protocol === "http:" ? link : null;
  } catch {
    return null;
  }
}

function EventRsvpForm({ eId, questions, allowPublicAttendees }) {
  const { updateAttendance } = useEventRsvp();
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  // Why the last RSVP did not go through, shown under the button.
  const [error, setError] = useState(null);
  const formId = useId();
  const firstInputRef = useRef(null);

  // Opening the questions moves focus to the first one.
  useEffect(() => {
    if (isOpen) firstInputRef.current?.focus();
  }, [isOpen]);

  const submit = async (rsvpAnswers, isPublic) => {
    setIsSending(true);
    setError(null);
    try {
      await updateAttendance(eId, { rsvpAnswers, isPublic });
    } catch (error) {
      setError(error.message || "Your RSVP didn't go through. Please try again.");
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (submitEvent) => {
    submitEvent.preventDefault();
    const formData = new FormData(submitEvent.currentTarget);
    submit(
      questions.map((question) => ({
        qId: question.qId,
        aString: formData.get(question.qId),
      })),
      allowPublicAttendees && formData.has("isPublic"),
    );
  };

  const errorMessage = error && (
    <p className="eventRsvp__error" role="alert">
      {error}
    </p>
  );

  // Closed: one button. With nothing to ask, it RSVPs straight away.
  if (!isOpen) {
    return (
      <>
        <button
          type="button"
          className="eventRsvp__button"
          aria-expanded={questions.length > 0 || allowPublicAttendees ? false : undefined}
          disabled={isSending}
          onClick={() => (questions.length > 0 || allowPublicAttendees ? setIsOpen(true) : submit([], false))}
        >
          {isSending ? "Sending…" : "RSVP"}
        </button>
        {errorMessage}
      </>
    );
  }

  return (
    <form id={formId} className="eventRsvp__form" onSubmit={handleSubmit}>
      {questions.map((question, index) => (
        <div className="eventRsvp__field" key={question.qId}>
          <label htmlFor={`${formId}-${question.qId}`}>
            {question.qString}
          </label>
          <input
            ref={index === 0 ? firstInputRef : undefined}
            id={`${formId}-${question.qId}`}
            name={question.qId}
            type="text"
            required
          />
        </div>
      ))}
      {allowPublicAttendees && (
        <label className="eventRsvp__consent">
          <input type="checkbox" name="isPublic" ref={questions.length === 0 ? firstInputRef : undefined} />
          Show my name on the public attendee list
        </label>
      )}
      <div className="eventRsvp__actions">
        <button
          type="submit"
          className="eventRsvp__button"
          disabled={isSending}
        >
          {isSending ? "Sending…" : allowPublicAttendees ? "Confirm RSVP" : "RSVP"}
        </button>
        <button
          type="button"
          className="eventRsvp__cancel"
          disabled={isSending}
          onClick={() => setIsOpen(false)}
        >
          Cancel
        </button>
      </div>
      {errorMessage}
    </form>
  );
}

function Registered({ event }) {
  const { updateAttendance } = useEventRsvp();
  const [canceling, setCanceling] = useState(false);
  const [error, setError] = useState(null);

  const cancel = async () => {
    setCanceling(true);
    setError(null);
    try {
      await updateAttendance(event.id, null);
    } catch (error) {
      setError(error.message || "Your RSVP couldn't be canceled. Please try again.");
    } finally {
      setCanceling(false);
    }
  };

  return (
    <>
      <div className="eventRsvp__confirmed" role="status">
        <span className="eventRsvp__badge" aria-hidden="true">
          <FontAwesomeIcon icon={faCheck} />
        </span>
        <span className="eventRsvp__confirmedText">
          <strong>You&apos;re on the list</strong>
          <span>{event.location ? `See you at ${event.location}` : "See you there"}</span>
        </span>
      </div>
      <button type="button" className="eventRsvp__cancel" disabled={canceling} onClick={cancel}>
        {canceling ? "Canceling…" : "Cancel RSVP"}
      </button>
      {error && <p className="eventRsvp__error" role="alert">{error}</p>}
    </>
  );
}

function EventRsvp({ event }) {
  const { isAuthenticated, signIn } = useAuthContext();
  const { detailsFor, retryDetails } = useEventRsvp();
  const { status, details } = detailsFor(event.id);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signInError, setSignInError] = useState(false);
  const preview = isPreviewEvent(event.id);

  if (event.start <= new Date()) return null;

  let content;
  if (status === "loading") {
    content = <p className="eventRsvp__note" role="status">Loading RSVP details…</p>;
  } else if (status !== "ready") {
    content = (
      <div className="eventRsvp__note" role="alert">
        <p>We couldn&apos;t load RSVP details.</p>
        <button type="button" className="eventRsvp__cancel" onClick={() => retryDetails(event.id)}>Try again</button>
      </div>
    );
  } else if (externalRegistration(details.eAltLink)) {
    const link = details.eAltLink;
    content = (
      <>
        <p className="eventRsvp__note">The organizer handles registration on another site.</p>
        <a className="eventRsvp__button" href={link.url} target="_blank" rel="noreferrer">
          {altLinkAction(link)}
          <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </>
    );
  } else if (!details.rsvpEnabled) {
    content = <p className="eventRsvp__note">No registration required.</p>;
  } else if (!isAuthenticated && !preview) {
    const startSignIn = async () => {
      setSignInError(false);
      setIsSigningIn(true);
      try {
        await signIn();
      } catch {
        setSignInError(true);
      } finally {
        setIsSigningIn(false);
      }
    };
    content = (
      <>
        <p className="eventRsvp__note">Sign in with your UW account to RSVP.</p>
        <button type="button" className="eventRsvp__button" disabled={isSigningIn} onClick={startSignIn}>
          {isSigningIn ? "Signing in…" : "Sign in to RSVP"}
        </button>
        {signInError && <p role="alert">Sign-in didn’t finish. Try again.</p>}
      </>
    );
  } else if (details.hasRSVPd) {
    content = <Registered event={event} />;
  } else {
    content = <EventRsvpForm eId={event.id} questions={details.rsvpQuestions ?? []} allowPublicAttendees={Boolean(details.showParticipants)} />;
  }

  return (
    <div className="eventRsvp">
      {preview && <p className="eventRsvp__note">Preview only · No real registration</p>}
      {content}
    </div>
  );
}

export default EventRsvp;
