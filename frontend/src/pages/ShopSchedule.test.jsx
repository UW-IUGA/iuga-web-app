/*
 * Purpose: Officer pickup Schedule page: loading the saved schedule, previewing edits, saving, server errors, and
 *          the access states.
 * Authentication/Authorization Requirements: Auth and the pickup API are mocked.
 * Expected Request Information: Officer form entries and the pickup API responses.
 * Expected Response Information: The preview card and the request sent.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShopSchedulePage from "./ShopSchedule";

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  permissionsLoading: false,
  user: { _id: "officer-1", name: { first: "Olive" } },
  signIn: vi.fn(),
  signOut: vi.fn(),
  can: () => true,
}));
vi.mock("../context/AuthContext", () => ({ useAuthContext: () => auth }));

const saved = {
  location: "MGH 4th floor",
  room: "iLounge (416)",
  slots: [{ date: "2099-12-07", startMinute: 720, endMinute: 960 }],
};

function respond(body, status = 200) {
  return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ShopSchedulePage />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  auth.can = () => true;
  auth.isAuthenticated = true;
});

describe("ShopSchedulePage", () => {
  it("loads the saved schedule into the form and the student preview", async () => {
    vi.stubGlobal("fetch", vi.fn(() => respond({ pickup: saved })));
    renderPage();
    expect(await screen.findByDisplayValue("MGH 4th floor")).toBeInTheDocument();
    expect(screen.getByText("MON, 12/7")).toBeInTheDocument();
    expect(screen.getByText("12–4PM")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save schedule" })).toBeDisabled();
  });

  it("saves edits and shows that checkout uses them", async () => {
    const fetchMock = vi.fn((url, options) =>
      options?.method === "PUT" ? respond({ pickup: JSON.parse(options.body) }) : respond({ pickup: saved }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    const room = await screen.findByDisplayValue("iLounge (416)");
    fireEvent.change(room, { target: { value: "Room 430" } });
    expect(screen.getByText("Room 430")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    expect(await screen.findByText("Saved. Checkout now shows this schedule.")).toBeInTheDocument();
    const put = fetchMock.mock.calls.find(([, options]) => options?.method === "PUT");
    expect(JSON.parse(put[1].body)).toEqual({ ...saved, room: "Room 430" });
  });

  it("shows the server's reason when a save is refused", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url, options) =>
        options?.method === "PUT"
          ? respond({ message: "Pickup days must be today or later." }, 400)
          : respond({ pickup: saved }),
      ),
    );
    renderPage();
    fireEvent.change(await screen.findByDisplayValue("MGH 4th floor"), { target: { value: "MGH" } });
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Pickup days must be today or later.");
  });

  it("asks for a date before saving a new pickup day", async () => {
    const fetchMock = vi.fn(() => respond({ pickup: saved }));
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    await screen.findByDisplayValue("MGH 4th floor");
    fireEvent.click(screen.getByRole("button", { name: "Add a pickup day" }));
    fireEvent.click(screen.getByRole("button", { name: "Save schedule" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a date");
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === "PUT")).toBe(false);
  });

  it("explains missing access without loading the schedule", async () => {
    auth.can = () => false;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    expect(await screen.findByText("No access to the pickup schedule")).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });
});
