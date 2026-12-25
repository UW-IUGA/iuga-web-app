/*
Purpose: Every previous event: the published ones that have ended, joined with their recaps.
Authentication/Authorization Requirements: None.
Expected Request Information: Optional query parameter category (Academic, Social or Career), so a
  filtered list can be shared. Any other value shows every event.
Expected Response Information: Events by quarter, newest first, a page at a time. If published events
  cannot load, the recaps still show, with a way to retry.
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
    const [shownCount, setShownCount] = useState(EVENTS_PER_PAGE);

    const category = EVENT_LABELS.find((label) => label === params.get("category")) ?? null;
    const pastEvents = useMemo(() => joinPastEvents(records.map(normalizeEvent), recaps, new Date()), [records]);
    const matches = inCategory(pastEvents, category);
    const firstRevealed = matches[shownCount - EVENTS_PER_PAGE];

    // Show more moves down the page, or away once everything shows, so focus goes to the first event it revealed.
    const firstRevealedLink = useRef(null);
    useEffect(() => {
        if (shownCount > EVENTS_PER_PAGE) firstRevealedLink.current?.focus();
    }, [shownCount]);

    const chooseCategory = (next) => {
        const updated = new URLSearchParams(params);
        if (next) updated.set("category", next);
        else updated.delete("category");
        setShownCount(EVENTS_PER_PAGE);
        setParams(updated, { replace: true });
    };

    return (
        <div className="eventsCalendar eventsCalendar--page">
            <div className="page page--events pastEventsArchive">
                <Breadcrumb parents={[{ label: "Events", to: "/events" }]} current="Previous events" />
                <h1 className="page__title">Previous events</h1>
                <CategoryFilter category={category} onChange={chooseCategory} />

                {status === "loading" ? (
                    <p role="status">Loading previous events…</p>
                ) : (
                    <>
                        {status === "failed" && (
                            <div className="pastEvents__note" role="alert">
                                <p>Some previous events couldn&apos;t load.</p>
                                <button type="button" onClick={retry}>
                                    Try again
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
                                onClick={() => setShownCount(shownCount + EVENTS_PER_PAGE)}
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
