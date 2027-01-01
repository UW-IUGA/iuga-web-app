import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import PastEvents from "./PastEvents";
import { photoAlbums } from "../../assets/data/PastEventsData";

const show = () => render(<PastEvents />, { wrapper: MemoryRouter });

describe("PastEvents", () => {
    test("shows each chosen album once, with its month, leading to the event's page", () => {
        show();
        const albumLinks = within(screen.getByRole("list")).getAllByRole("link");

        expect(albumLinks.map((link) => link.getAttribute("href"))).toEqual(
            photoAlbums.map(({ id }) => `/events/past/${id}`),
        );
        expect(albumLinks[0]).toHaveAccessibleName(/Gingerbread House Decorating Competition\s*December 2026/);
    });

    test("leads to the full list of previous events", () => {
        show();
        expect(screen.getByRole("link", { name: "Browse previous events" })).toHaveAttribute("href", "/events/past");
    });

    test("offers a drafted email to IUGA for organizations that want to collaborate", () => {
        HTMLDialogElement.prototype.showModal = function showModal() {
            this.open = true;
        };
        show();
        fireEvent.click(screen.getByRole("button", { name: "Email us" }));

        const dialog = screen.getByRole("dialog", { name: "Collaborate with IUGA" });
        expect(within(dialog).getByText("iuga@uw.edu")).toBeInTheDocument();
    });
});
