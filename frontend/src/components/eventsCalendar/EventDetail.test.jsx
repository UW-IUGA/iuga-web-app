/*
Purpose: The top of an event's detail in the calendar: its photo, or a contour banner when it has none.
Expected Request Information: Event records normalised for the calendar.
Expected Response Information: The rendered detail, outside the RSVP provider.
*/
import { describe, expect, test } from "vitest";
import { render } from "@testing-library/react";
import "@testing-library/jest-dom";
import { normalizeEvent } from "../../utils/calendar/calendar";
import EventDetail from "./EventDetail";

const listed = (fields) =>
    normalizeEvent({
        eId: "662450848a5036a39183aa2e",
        eName: "Industry Panel",
        eStartDate: "2026-11-25T02:00:00.000Z",
        eLabels: ["Career"],
        ...fields,
    });

describe("EventDetail cover", () => {
    test("shows deduplicated host logos from the organizer field and title", () => {
        const { getByRole, queryByRole } = render(
            <EventDetail
                event={listed({
                    eName: "IUGA × WINFO: Gingerbread panel (not BINFOs)",
                    eOrganizers: "Informatics Undergraduate Association",
                })}
            />,
        );

        expect(getByRole("img", { name: "IUGA icon" })).toHaveAttribute("src", "/iuga-logo.png");
        expect(getByRole("img", { name: /Women in Informatics/ })).toBeInTheDocument();
        expect(queryByRole("img", { name: /Black in Informatics/ })).not.toBeInTheDocument();
    });

    test("uses the Resources icon treatment for names from the Discord organizer field", () => {
        const { getByRole } = render(<EventDetail event={listed({ eOrganizers: "UX @ UW, WINFO and IUGA" })} />);

        expect(getByRole("img", { name: "UX @ UW Club icon" }).parentElement).toHaveClass("resourceCardIcon");
        expect(getByRole("img", { name: /Women in Informatics/ })).toBeInTheDocument();
        expect(getByRole("img", { name: "IUGA icon" }).parentElement).toHaveClass("resourceCardIcon--inset");
    });

    test("an event with a photo shows the photo and no contour banner", () => {
        const { container } = render(<EventDetail event={listed({ eThumbnailPath: "/assets/events/panel.webp" })} />);

        expect(container.querySelector(".detail__photo")).toHaveAttribute("src", "/assets/events/panel.webp");
        expect(container.querySelector(".contourCover")).not.toBeInTheDocument();
    });

    test("an event without a photo shows a decorative contour banner in its category colour", () => {
        const { container } = render(<EventDetail event={listed()} />);
        const banner = container.querySelector(".contourCover");

        expect(container.querySelector(".detail__photo")).not.toBeInTheDocument();
        expect(banner).toHaveAttribute("aria-hidden", "true");
        expect(banner).toHaveClass("contourCover--career");
    });
});
