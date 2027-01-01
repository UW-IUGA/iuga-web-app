/*
Purpose: Load the public event list from the server or use sample events outside production.

Expected Response Information:
- records: the list as the API returns it (eId, eName, eStartDate, eEndDate, eLabels, ...).
- status: "loading" until the first list arrives, "ready" once it has, "failed" if it could not be fetched.
  A list that is already showing stays "ready" while it is loaded again. The last list loaded shows at
  once on the next page that asks, so Back can return a visitor to their place.
- retry: asks for the list again, for a visitor's "Try again" after a failure.
*/

import { useCallback, useEffect, useState } from "react";
import { SAMPLE_EVENTS } from "../assets/mock-data/eventData";
import { isProduction } from "../runtime";

let lastList = null;
export const forgetEventList = () => {
    lastList = null;
};

export default function useEventList() {
    const [records, setRecords] = useState(() => lastList ?? []);
    const [status, setStatus] = useState(() => (lastList ? "ready" : "loading"));
    // Bumped to ask for the list again.
    const [request, setRequest] = useState(0);
    const retry = useCallback(() => setRequest((count) => count + 1), []);

    useEffect(() => {
        if (!isProduction) {
            setRecords(SAMPLE_EVENTS);
            setStatus("ready");
            return undefined;
        }

        let isCurrent = true;
        setStatus((current) => (current === "ready" ? current : "loading"));

        fetch("/api/v1/events/", { method: "GET" })
            .then((res) => {
                if (!res.ok) throw new Error(`${res.status}, ${res.statusText}`);
                return res.json();
            })
            .then((list) => {
                if (!isCurrent) return;
                lastList = list;
                setRecords(list);
                setStatus("ready");
            })
            .catch((error) => {
                console.error("Unable to load events", error);
                if (isCurrent) setStatus(lastList ? "ready" : "failed");
            });

        return () => {
            isCurrent = false;
        };
    }, [request]);

    return { records, status, retry };
}
