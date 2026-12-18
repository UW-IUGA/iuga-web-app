/*
Purpose: The top of an event's detail in the calendar: its photo, or a contour banner when it has none.
Expected Request Information: Event records normalised for the calendar.
Expected Response Information: The rendered detail, outside the RSVP provider.
*/
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import "@testing-library/jest-dom";
import winfoLogo from "../../assets/logos/winfo-logo.jpeg";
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

const renderWithOrganizers = (eOrganizers) =>
    render(
        <MemoryRouter>
            <EventDetail event={listed({ eOrganizers })} />
        </MemoryRouter>,
    );

const organizerList = () => screen.getByRole("list");

describe("EventDetail organizers", () => {
    test("a known club shows its logo and short name as one link to its Resources entry", () => {
        renderWithOrganizers("Women in Informatics");

        const link = screen.getByRole("link", { name: "WINFO" });
        expect(link).toHaveAttribute("href", "/resources#resource-winfo");
        expect(link.querySelector("img")).toHaveAttribute("src", winfoLogo);
    });

    test("a collaboration shows every co-host, each with its own link", () => {
        renderWithOrganizers("IUGA x Winfo");

        const items = within(organizerList()).getAllByRole("listitem");
        expect(items).toHaveLength(2);
        expect(within(items[0]).getByRole("link", { name: "IUGA" })).toHaveAttribute("href", "/about");
        expect(within(items[1]).getByRole("link", { name: "WINFO" })).toBeInTheDocument();
    });

    test("an unknown co-host stays as entered, without a logo or link", () => {
        renderWithOrganizers("IUGA x iStartup Lab");

        const items = within(organizerList()).getAllByRole("listitem");
        expect(items[1]).toHaveTextContent("iStartup Lab");
        expect(within(items[1]).queryByRole("link")).not.toBeInTheDocument();
        expect(items[1].querySelector("img")).toBeNull();
    });

    test("an event without organizers has no Organizers row", () => {
        renderWithOrganizers("");

        expect(screen.queryByText("Organizers")).not.toBeInTheDocument();
    });
});
