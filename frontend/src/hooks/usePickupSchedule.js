import { useEffect, useState } from "react";
import { PICKUP_API } from "../utils/shopPickup";

// Read the public schedule when enabled. A failed read leaves the last result alone;
// callers decide how to present an unset schedule.
export default function usePickupSchedule({ enabled = true } = {}) {
  const [pickup, setPickup] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;

    async function loadSchedule() {
      try {
        const response = await fetch(PICKUP_API);
        if (!response?.ok) return;
        const body = await response.json();
        if (active && body?.pickup) setPickup(body.pickup);
      } catch {
        // The public schedule is optional; a failed read is not an empty schedule.
      }
    }

    loadSchedule();
    return () => {
      active = false;
    };
  }, [enabled]);

  return pickup;
}
