import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from "react";
import { useAuthContext } from "../../context/AuthContext";
import { changeEventAttendance, loadEventAttendance } from "./eventAttendance";

const EventRsvpContext = createContext(null);

// Shares one event's loaded details and the RSVPs made this sign-in session across
// every view that shows the event (popover, day overlay, day view).
export function EventRsvpProvider({ children }) {
    const { isAuthenticated, user } = useAuthContext();
    const student = isAuthenticated ? (user?._id ?? true) : null;
    // eId -> { status: "loading" | "ready" | "failed", details }
    const [details, setDetails] = useState(() => new Map());
    const requested = useRef(new Set());
    const [session, setSession] = useState(0);
    // The sign-in session the loaded details belong to, readable from a request still in flight.
    const detailsSession = useRef(0);
    const lastStudent = useRef(student);

    // A new session sees its own RSVP state, so drop what the last one loaded.
    // Mounting is not a change of sign-in, and resetting then would forget details
    // that the first events on screen have already asked for.
    useLayoutEffect(() => {
        if (lastStudent.current === student) return;
        lastStudent.current = student;
        detailsSession.current += 1;
        setSession((current) => current + 1);
        setDetails(new Map());
        requested.current = new Set();
    }, [student]);

    const load = useCallback((eId, { keepVisible = false } = {}) => {
        const session = detailsSession.current;
        // A reply for a session that has since ended describes the wrong student.
        const save = (entry) => {
            if (detailsSession.current === session) setDetails((current) => new Map(current).set(eId, entry));
        };
        requested.current.add(eId);
        if (!keepVisible) save({ status: "loading", details: null });
        return loadEventAttendance(eId)
            .then((loaded) => save({ status: "ready", details: loaded }))
            .catch((error) => {
                save({ status: error.status === 404 ? "notFound" : "failed", details: null });
            });
    }, []);

    // A new function each sign-in session, so every event detail on screen asks
    // again once the session's change has dropped its details.
    const requestDetails = useCallback(
        (eId) => {
            if (eId && !requested.current.has(eId)) load(eId);
        },
        [load, session],
    );

    const updateAttendance = async (eId, registration) => {
        const startedIn = detailsSession.current;
        await changeEventAttendance(eId, registration);
        if (detailsSession.current === startedIn) await load(eId, { keepVisible: true });
    };

    const value = {
        detailsFor: (eId) => details.get(eId) ?? { status: "loading", details: null },
        requestDetails,
        retryDetails: load,
        updateAttendance,
    };

    return <EventRsvpContext.Provider value={value}>{children}</EventRsvpContext.Provider>;
}

// Null outside the provider, where event details show without an RSVP block.
export function useEventRsvp() {
    return useContext(EventRsvpContext);
}
