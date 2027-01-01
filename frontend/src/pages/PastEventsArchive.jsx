/*
Purpose: Every previous event: the published ones that have ended, joined with their recaps.
Authentication/Authorization Requirements: None.
Expected Request Information: Optional query parameters: category (Academic, Social or Career), so a
  filtered list can be shared, and show, how many events are listed, so Back keeps them. Any other
  value shows every event, or the first page.
Expected Response Information: Events by quarter, newest first, a page at a time. If published events
  cannot load, the recaps still show, with a way to retry, and stay on screen while it retries.
*/

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { pastEvents as recaps } from "../assets/data/PastEventsData";
import Breadcrumb from "../components/Breadcrumb";
import PastEventRow from "../components/PastEventRow";
import useEventList from "../hooks/useEventList";
import { EVENT_LABELS, normalizeEvent } from "../utils/calendar/calendar";
import { groupByQuarter, inCategory, joinPastEvents } from "../utils/pastEvents";

const EVENTS_PER_PAGE = 12;

function CategoryFilter({ category, onChange }) {
    return (
        <div className="pastEvents__filter" role="group" aria-label="Filter previous events">
            {[null, ...EVENT_LABELS].map((option) => (
                <button
                    className="pastEvents__filterButton"
                    type="button"
                    aria-pressed={category === option}
                    key={option ?? "all"}
                    onClick={() => onChange(option)}
                >
                    {option ?? "All"}
                </button>
            ))}
        </div>
    );
}

function PastEventsArchivePage() {
    const [params, setParams] = useSearchParams();
    const { records, status, retry } = useEventList();
    const [hasRetried, setHasRetried] = useState(false);
    const isRetrying = hasRetried && status === "loading";

    const category = EVENT_LABELS.find((label) => label === params.get("category")) ?? null;
    const requestedCount = Number.parseInt(params.get("show"), 10);
    const shownCount = requestedCount > EVENTS_PER_PAGE ? requestedCount : EVENTS_PER_PAGE;
    const pastEvents = useMemo(() => joinPastEvents(records.map(normalizeEvent), recaps, new Date()), [records]);
    const matches = inCategory(pastEvents, category);
    const firstRevealed = matches[shownCount - EVENTS_PER_PAGE];

    // Show more moves down the page, or away once everything shows, so focus goes to the first event it revealed.
    // Only after a press: coming back to a longer list leaves focus alone.
    const firstRevealedLink = useRef(null);
    const hasPressedMore = useRef(false);
    useEffect(() => {
        if (hasPressedMore.current) firstRevealedLink.current?.focus();
        hasPressedMore.current = false;
    }, [shownCount]);

    const showMore = () => {
        const updated = new URLSearchParams(params);
        updated.set("show", shownCount + EVENTS_PER_PAGE);
        hasPressedMore.current = true;
        setParams(updated, { replace: true });
    };

    const retryLoad = () => {
        setHasRetried(true);
        retry();
    };

    const chooseCategory = (next) => {
        const updated = new URLSearchParams(params);
        if (next) updated.set("category", next);
        else updated.delete("category");
        updated.delete("show");
        setParams(updated, { replace: true });
    };

    return (
        <div className="eventsCalendar eventsCalendar--page">
            <div className="page page--events pastEventsArchive">
                <Breadcrumb parents={[{ label: "Events", to: "/events" }]} current="Previous events" />
                <h1 className="page__title">Previous events</h1>
                <CategoryFilter category={category} onChange={chooseCategory} />

                {status === "loading" && !isRetrying ? (
                    <p role="status">Loading previous events…</p>
                ) : (
                    <>
                        {(status === "failed" || isRetrying) && (
                            <div className="pastEvents__note" role="alert">
                                <p>Some previous events couldn&apos;t load.</p>
                                <button type="button" onClick={retryLoad}>
                                    {isRetrying ? "Trying again…" : "Try again"}
                                </button>
                            </div>
                        )}
                        {category && matches.length === 0 && <p>No previous {category} events yet.</p>}
                        {groupByQuarter(matches.slice(0, shownCount)).map(({ quarter, events }) => (
                            <section key={quarter}>
                                <h2 className="pastEvents__quarterName">{quarter}</h2>
                                <ul className="pastEvents__rows">
                                    {events.map((event) => (
                                        <li key={event.id}>
                                            <PastEventRow
                                                event={event}
                                                linkRef={event === firstRevealed ? firstRevealedLink : undefined}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))}
                        {shownCount < matches.length && (
                            <button
                                className="pastEvents__more"
                                type="button"
                                onClick={showMore}
                            >
                                Show {Math.min(EVENTS_PER_PAGE, matches.length - shownCount)} more
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

export default PastEventsArchivePage;
