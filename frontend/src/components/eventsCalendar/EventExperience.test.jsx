import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { EventDiscovery, EventExperience } from "./EventExperience";

const event = {
    id: "resume-lab",
    name: "Resume lab",
    start: new Date(Date.now() + 86_400_000),
    labels: ["Career"],
    description: "Bring a draft resume.",
    organizers: "IUGA",
    location: "Mary Gates Hall",
    participants: 6,
    showParticipants: true,
};
const renderInRouter = (component) => render(<MemoryRouter>{component}</MemoryRouter>);

describe("Student event experience", () => {
    it("links to an upcoming event and displays its published count", () => {
        renderInRouter(<EventDiscovery events={[event, { ...event, id: "past", name: "Past event", start: new Date(0) }]} />);
        expect(screen.getByRole("link", { name: /Resume lab/ })).toHaveAttribute("href", "/events/resume-lab");
        expect(screen.getByText("6 going")).toBeVisible();
        expect(screen.queryByText("Past event")).not.toBeInTheDocument();
    });

    it("shows the count but reveals only the supplied public attendee list", () => {
        renderInRouter(<EventExperience event={event} details={{ participants: 6, publicAttendees: [{ name: "Riley Chen" }], eEligibility: "Open to all UW students" }}><button>RSVP</button></EventExperience>);
        expect(screen.getByRole("heading", { name: "Resume lab" })).toBeVisible();
        expect(screen.getByText("Open to all UW students")).toBeVisible();
        expect(screen.getByRole("button", { name: "RSVP" })).toBeVisible();
        const disclosure = screen.getByRole("button", { name: /View public attendees/ });
        expect(disclosure).toHaveTextContent("6 going");
        expect(disclosure).toHaveTextContent("Riley");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        fireEvent.click(disclosure);
        const roster = screen.getByRole("dialog", { name: "Who's going?" });
        expect(within(roster).getByText("Riley Chen")).toBeVisible();
        expect(within(roster).getAllByRole("listitem")).toHaveLength(1);
        expect(roster.querySelector("img")).toBeNull();
        expect(disclosure.querySelector("img")).toBeNull();

        fireEvent.click(within(roster).getByRole("button", { name: "Close attendee list" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        fireEvent.click(disclosure);
        expect(screen.getByRole("dialog")).toBeVisible();
    });

    it("removes a broken profile image without replacing it", () => {
        renderInRouter(<EventExperience event={event} details={{
            participants: 1,
            publicAttendees: [{ name: "Riley Chen", avatarUrl: "/profile/riley.webp" }],
        }} />);
        const disclosure = screen.getByRole("button", { name: /View public attendees/ });
        const photo = disclosure.querySelector("img");
        expect(photo).toHaveAttribute("src", "/profile/riley.webp");
        fireEvent.error(photo);
        expect(disclosure.querySelector("img")).toBeNull();
        expect(disclosure).toHaveTextContent("Riley");
    });

    it("offers the event permalink when clipboard access is unavailable", async () => {
        const clipboard = navigator.clipboard;
        Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText: vi.fn().mockRejectedValue(new Error("Clipboard denied")) },
        });
        try {
            renderInRouter(<EventExperience event={event} />);
            fireEvent.click(screen.getByRole("button", { name: "Share event" }));
            const input = await screen.findByRole("textbox", { name: "Copy this event link" });
            expect(input).toHaveValue(new URL("/events/resume-lab", window.location.origin).href);
        } finally {
            Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
        }
    });

    it("invites the first RSVP without offering an empty roster", () => {
        renderInRouter(<EventExperience event={event} details={{ participants: 0, publicAttendees: [] }} />);
        expect(screen.getByText("0 going")).toBeVisible();
        expect(screen.getByText("Be the first to RSVP")).toBeVisible();
        expect(screen.queryByRole("button", { name: /View public attendees/ })).not.toBeInTheDocument();
    });

    it("shows only the aggregate when all attendees RSVP privately", () => {
        renderInRouter(<EventExperience event={event} details={{ participants: 3, publicAttendees: [] }} />);
        expect(screen.getByText("3 going")).toBeVisible();
        expect(screen.getByText("No public names to show")).toBeVisible();
        expect(screen.queryByRole("button", { name: /View public attendees/ })).not.toBeInTheDocument();
    });

    it("offers the same share action as an invitation after registering", () => {
        renderInRouter(<EventExperience event={event} details={{ hasRSVPd: true }} />);
        expect(screen.getByRole("button", { name: "Invite a friend" })).toBeVisible();
        expect(screen.queryByRole("button", { name: "Share event" })).not.toBeInTheDocument();
    });

    it("does not display a count or roster when an organizer hides participation", () => {
        renderInRouter(<EventExperience event={event} details={{ participants: 6, showParticipants: false, publicAttendees: [{ name: "Hidden visitor" }] }}/>);
        expect(screen.queryByText("6 going")).not.toBeInTheDocument();
        expect(screen.queryByText("Hidden visitor")).not.toBeInTheDocument();
    });
});
