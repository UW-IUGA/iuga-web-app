import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import GetInvolvedPage from "./GetInvolved";

afterEach(() => {
    vi.unstubAllGlobals();
});

test("offers only current committees and their leaders", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: "success", application: { isOpen: false } }),
    }));

    render(<MemoryRouter><GetInvolvedPage /></MemoryRouter>);

    const committees = screen.getByRole("region", { name: "Find your way to contribute" });
    expect(within(committees).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent))
        .toEqual(["IT Committee", "Creative Committee"]);
    const leaders = screen.getByRole("group", { name: "Committee lead profiles" });
    expect(within(leaders).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent))
        .toEqual(["Ellie Marsh", "Yonie Rivera"]);
    expect(screen.queryByText(/Nitya Shankar/)).not.toBeInTheDocument();
    expect(await screen.findAllByRole("button", { name: /Contact/ })).toHaveLength(2);
});

test("asks the recruitment API for the Creative committee's application status", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ status: "success", application: { isOpen: false } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<MemoryRouter><GetInvolvedPage /></MemoryRouter>);

    await screen.findAllByRole("button", { name: /Contact/ });
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/recruitment/Creative", { cache: "no-store" });
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("/creative"))).toBe(false);
});
