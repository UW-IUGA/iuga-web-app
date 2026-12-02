import { categoriesFor } from "./eventStreams";

// Public categories in the order the event filters list them.
export const EVENT_LABELS = ["Academic", "Career", "Social"];
export const DEFAULT_EVENT_CATEGORY = "Academic";

// Use the first recognized category where there is room to draw only one.
export const primaryCategory = (event) => {
    const name = categoriesFor(event).find((category) => EVENT_LABELS.includes(category)) ?? DEFAULT_EVENT_CATEGORY;
    return { name, className: name.toLowerCase() };
};
