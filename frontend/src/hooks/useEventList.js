/*
Purpose: Load the public event list from the server or use sample events outside production.

Expected Request Information:
- refreshKey: optional. A change reloads the list without hiding records already on screen.

Expected Response Information:
- records: the list as the API returns it (eId, eName, eStartDate, eEndDate, eLabels, ...).
- status: "loading" until the first list arrives, "ready" once it has, "failed" if it could not be fetched.
  A list that is already showing stays "ready" while it is refreshed.
- retry: asks for the list again, for a visitor's "Try again" after a failure.
*/

import { useCallback, useEffect, useState } from "react";
import { mockCalendarData } from "../assets/mock-data/MockCalendarData";
import { mockUpcomingEvents } from "../assets/mock-data/MockUpcomingEvents";
import { loadPreviewEvents } from "../components/eventsCalendar/eventAttendance";
import { isProduction } from "../runtime";

const SAMPLE_EVENTS = [...mockCalendarData, ...mockUpcomingEvents];

export default function useEventList({ refreshKey } = {}) {
    const [records, setRecords] = useState([]);
    const [status, setStatus] = useState("loading");
    // Bumped to ask for the list again.
    const [request, setRequest] = useState(0);
    const retry = useCallback(() => setRequest((count) => count + 1), []);

    useEffect(() => {
        let isCurrent = true;
        if (!isProduction) {
            loadPreviewEvents()
                .then(({ sampleEventExperiences }) => {
                    if (!isCurrent) return;
                    setRecords([...sampleEventExperiences(), ...SAMPLE_EVENTS]);
                    setStatus("ready");
                })
                .catch(() => { if (isCurrent) setStatus("failed"); });
            return () => { isCurrent = false; };
        }

        setStatus((current) => (current === "ready" ? current : "loading"));

        fetch("/api/v1/events/", { method: "GET" })
            .then((res) => {
                if (!res.ok) throw new Error(`${res.status}, ${res.statusText}`);
                return res.json();
            })
            .then((list) => {
                if (!isCurrent) return;
                setRecords(list);
                setStatus("ready");
            })
            .catch((error) => {
                console.error("Unable to load events", error);
                if (isCurrent) setStatus("failed");
            });

        return () => {
            isCurrent = false;
        };
    }, [refreshKey, request]);

    return { records, status, retry };
}
