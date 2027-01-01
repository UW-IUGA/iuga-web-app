/*
Purpose: The full list of previous events: what it lists, its filter, Show more, failures, and accessibility.
Authentication/Authorization Requirements: Runtime mode and the API are mocked; no sign-in or network.
*/
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import axe from "axe-core";
import { MemoryRouter, useLocation } from "react-router-dom";
import { pastEvents as recaps } from "../assets/data/PastEventsData";
import PastEventsArchivePage from "./PastEventsArchive";
import { forgetEventList } from "../hooks/useEventList";

vi.mock("../runtime", () => ({ isProduction: true, apiBaseUrl: "" }));

const published = (index, fields) => ({
    eId: `record-${index}`,
    eName: `Published ${index}`,
    eOrganizers: "IUGA",
    eStartDate: `2025-01-${String(index).padStart(2, "0")}T18:00:00-08:00`,
    eLabels: ["Social"],
    ...fields,
});

const respondWith = (records) => ({ ok: true, json: () => Promise.resolve(records) });
const Address = () => <output>{useLocation().search}</output>;

async function visit(address = "/events/past") {
    const view = render(
        <MemoryRouter initialEntries={[address]}>
            <PastEventsArchivePage />
            <Address />
        </MemoryRouter>,
    );
    await act(async () => {});
    return view;
}

const eventNames = () => screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
const chooseCategory = (name) =>
    fireEvent.click(within(screen.getByRole("group", { name: "Filter previous events" })).getByRole("button", { name }));

let fetchSpy;
beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T12:00:00-08:00") });
    fetchSpy = vi.spyOn(global, "fetch");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

afterEach(forgetEventList);

describe("Previous events page", () => {
    test("lists published events and recaps together, each once, by quarter", async () => {
        const gingerbread = published(1, {
            eId: recaps[0].eventId,
            eName: recaps[0].name,
            eStartDate: recaps[0].start.toISOString(),
        });
        fetchSpy.mockResolvedValue(respondWith([gingerbread, published(2)]));
        const { container } = await visit();

        expect(eventNames()).toEqual([...recaps.map(({ name }) => name), "Published 2"]);
        expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
            "Autumn 2026",
            "Winter 2025",
        ]);
        const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
        expect(results.violations.map(({ id }) => id)).toEqual([]);
    });

    test("a category shows only its events and stays in the address, and All clears it", async () => {
        fetchSpy.mockResolvedValue(respondWith([published(1, { eLabels: ["Professional"] }), published(2)]));
        await visit();
        chooseCategory("Career");
        expect(eventNames()).toEqual(["IUGA Portfolio Clinic", "Networking with Accenture", "Published 1"]);
        expect(screen.getByText("?category=Career")).toBeInTheDocument();

        chooseCategory("All");
        expect(eventNames()).toHaveLength(recaps.length + 2);
        expect(screen.queryByText("?category=Career")).not.toBeInTheDocument();
    });

    test("opens on the category in a shared link", async () => {
        fetchSpy.mockResolvedValue(respondWith([published(1)]));
        await visit("/events/past?category=Career");
        expect(eventNames()).toEqual(["IUGA Portfolio Clinic", "Networking with Accenture"]);
    });

    test("Show more adds the next events and moves focus to the first of them", async () => {
        fetchSpy.mockResolvedValue(respondWith(Array.from({ length: 10 }, (_, index) => published(index + 1))));
        await visit();
        expect(eventNames()).toHaveLength(12);

        fireEvent.click(screen.getByRole("button", { name: "Show 4 more" }));

        expect(eventNames()).toHaveLength(16);
        expect(document.activeElement).toHaveTextContent(eventNames()[12]);
        expect(screen.queryByRole("button", { name: /^Show/ })).not.toBeInTheDocument();
    });

    test("Show more stays in the address, so coming back lists the same events without moving focus", async () => {
        fetchSpy.mockResolvedValue(respondWith(Array.from({ length: 10 }, (_, index) => published(index + 1))));
        await visit();
        fireEvent.click(screen.getByRole("button", { name: "Show 4 more" }));
        expect(screen.getByText("?show=24")).toBeInTheDocument();

        cleanup();
        await visit("/events/past?show=24");

        expect(eventNames()).toHaveLength(16);
        expect(document.activeElement).toBe(document.body);

        chooseCategory("Social");
        expect(screen.getByText("?category=Social")).toBeInTheDocument();
    });

    test("coming back lists the last loaded events at once, so the browser can return to the same place", async () => {
        fetchSpy.mockResolvedValue(respondWith([published(1)]));
        await visit();
        cleanup();

        fetchSpy.mockReturnValue(new Promise(() => {}));
        await visit();

        expect(eventNames()).toContain("Published 1");
    });

    test("the list and the retry button stay on screen while a retry is loading", async () => {
        fetchSpy.mockResolvedValue({ ok: false, status: 500, statusText: "Error" });
        await visit();
        const button = screen.getByRole("button", { name: "Try again" });
        button.focus();

        fetchSpy.mockReturnValue(new Promise(() => {}));
        fireEvent.click(button);

        expect(eventNames()).toHaveLength(recaps.length);
        expect(screen.getByRole("button", { name: "Trying again…" })).toBe(document.activeElement);
    });

    test("when published events cannot load, recaps still show and a retry brings the rest", async () => {
        fetchSpy.mockResolvedValue({ ok: false, status: 500, statusText: "Error" });
        await visit();
        expect(eventNames()).toHaveLength(recaps.length);
        expect(screen.getByRole("alert")).toHaveTextContent("Some previous events couldn't load.");

        fetchSpy.mockResolvedValue(respondWith([published(1)]));
        fireEvent.click(screen.getByRole("button", { name: "Try again" }));
        await act(async () => {});
        expect(eventNames()).toContain("Published 1");
    });
});
