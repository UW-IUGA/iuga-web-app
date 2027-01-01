/*
Purpose: A previous event's own page: which event an address opens, its photos, and its accessibility.
Authentication/Authorization Requirements: Runtime mode and the API are mocked; no sign-in or network.
*/
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import axe from "axe-core";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { pastEvents as recaps } from "../assets/data/PastEventsData";
import PastEventPage from "./PastEvent";
import { forgetEventList } from "../hooks/useEventList";

vi.mock("../runtime", () => ({ isProduction: true, apiBaseUrl: "" }));

const IFORMAL = {
    eId: "664d4fc9240ddc29eca19b97",
    eName: "iFormal",
    eOrganizers: "IUGA",
    eStartDate: "2024-05-25T02:00:00.000Z",
    eLocation: "The 101",
    eDescription: "Step into the City of Stars.",
    eLabels: ["Social"],
    eThumbnailPath: "uploads/iformal.png",
};

async function visit(id) {
    const view = render(
        <MemoryRouter initialEntries={[`/events/past/${id}`]}>
            <Routes>
                <Route path="/events/past/:id" element={<PastEventPage />} />
            </Routes>
        </MemoryRouter>,
    );
    await act(async () => {});
    return view;
}

const trail = () =>
    within(screen.getByRole("navigation", { name: "Breadcrumb" }))
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]);

let fetchSpy;
beforeEach(() => {
    fetchSpy = vi.spyOn(global, "fetch").mockResolvedValue({ ok: true, json: () => Promise.resolve([IFORMAL]) });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

afterEach(forgetEventList);

describe("Past event page", () => {
    test("shows a recap with every photo, each opening the viewer at its place", async () => {
        const clinic = recaps.find(({ id }) => id === "portfolio-clinic");
        const { container } = await visit(clinic.id);

        expect(screen.getByRole("heading", { level: 1, name: clinic.name })).toBeInTheDocument();
        expect(screen.getByText(/Led by Ellie Marsh/)).toBeInTheDocument();
        // An album is opened from the Events page itself, so its trail leads straight back there.
        expect(trail()).toEqual([["Events", "/events"]]);
        const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
        expect(results.violations.map(({ id }) => id)).toEqual([]);

        const photos = screen.getAllByRole("button", { name: /^Open photo/ });
        expect(photos).toHaveLength(clinic.photos.length);
        fireEvent.click(photos[2]);
        expect(within(screen.getByRole("dialog")).getByText(`3 / ${clinic.photos.length}`)).toBeInTheDocument();
    });

    test("shows a published event that has no recap", async () => {
        await visit(IFORMAL.eId);

        expect(screen.getByRole("heading", { level: 1, name: "iFormal" })).toBeInTheDocument();
        expect(screen.getByText("Step into the City of Stars.")).toBeInTheDocument();
        expect(trail()).toEqual([["Events", "/events"], ["Previous events", "/events/past"]]);
    });

    test("an unknown address says so and leads back to Events", async () => {
        await visit("nope");

        expect(screen.getByRole("heading", { name: "We couldn't find that event" })).toBeInTheDocument();
        expect(trail()).toEqual([["Events", "/events"], ["Previous events", "/events/past"]]);
    });

    test("offers another try, rather than calling the event missing, when the list cannot load", async () => {
        fetchSpy.mockResolvedValue({ ok: false, status: 500, statusText: "Error" });
        await visit(IFORMAL.eId);

        expect(screen.getByRole("alert")).toHaveTextContent("couldn't load this event");
        expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    });
});
