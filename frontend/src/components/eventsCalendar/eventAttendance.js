import { isProduction } from "../../runtime";

// Vite drops this import entirely in the production build.
export const loadPreviewEvents = import.meta.env.MODE === "production"
  ? null
  : () => import("../../assets/mock-data/MockEventExperience");

export const isPreviewEvent = (eventId) => !isProduction && eventId?.startsWith("preview-");

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const content = await response.json();
  if (!response.ok || content.status === "error") {
    const error = new Error(content.message || "Please try again.");
    error.status = response.status;
    throw error;
  }
  return content;
}

export async function loadEventAttendance(id) {
  if (isProduction) {
    return fetchJson(`/api/v1/events/id/${encodeURIComponent(id)}`, { method: "GET" });
  }
  const [{ mockCalendarData, mockEvent }, { mockUpcomingEvents }, preview] = await Promise.all([
    import("../../assets/mock-data/MockCalendarData"),
    import("../../assets/mock-data/MockUpcomingEvents"),
    loadPreviewEvents(),
  ]);
  const sample = [...preview.sampleEventExperiences(), ...mockUpcomingEvents, ...mockCalendarData]
    .find((event) => event.eId === id);
  if (!sample) throw Object.assign(new Error("Event not found."), { status: 404 });
  return isPreviewEvent(id) ? sample : preview.exampleAttendance({ ...mockEvent, ...sample });
}

export async function changeEventAttendance(id, registration) {
  if (!isProduction) {
    const { setPreviewRegistration } = await loadPreviewEvents();
    setPreviewRegistration(id, Boolean(registration), registration?.isPublic);
    return;
  }

  if (registration) {
    await fetchJson("/api/v1/events/rsvp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eId: id, ...registration }),
    });
  } else {
    await fetchJson(`/api/v1/events/rsvp/${encodeURIComponent(id)}`, { method: "DELETE" });
  }
}
