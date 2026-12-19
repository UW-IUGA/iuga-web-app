/*
 * Purpose: Officer Insights page behavior: loading the summary, switching the range and measure, logging a
 *          post and copying its tracked link, deleting a post through the confirmation, the plain-words
 *          comparison of orders before and after a post, and the sign-in, access, and failure states.
 * Authentication/Authorization Requirements: Auth and the insights API are mocked; no live orders.
 * Expected Request Information: Officer clicks and form entries, and the insights API responses.
 * Expected Response Information: Totals, the chart's data table, post cards, the requests sent.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShopInsightsPage, { binLabel, dateTickIndexes, describeLift, hourBins } from "./ShopInsights";

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  authLoading: false,
  user: { _id: "officer-1", name: { first: "Olive" } },
  signIn: vi.fn(),
  signOut: vi.fn(),
  can: () => true,
}));
vi.mock("../context/AuthContext", () => ({ useAuthContext: () => auth }));

const POST_ID = "64b0000000000000000000aa";

const hoodie = (size, quantity) => ({ name: "Hoodie", size, quantity });
const tote = (quantity) => ({ name: "Tote Bag", size: "One Size", quantity });

function order(day, minute, items, overrides = {}) {
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  return { day, minute, units, items, referral: null, heardFrom: null, ...overrides };
}

function insights(overrides = {}) {
  return {
    days: 30,
    windowDays: 3,
    daily: [
      { date: "2030-03-01", orders: 1, units: 2 },
      { date: "2030-03-02", orders: 4, units: 6 },
      { date: "2030-03-03", orders: 0, units: 0 },
    ],
    totals: { orders: 5, units: 8 },
    times: [
      order("2030-03-01", 19 * 60, [hoodie("M", 2)]),
      order("2030-03-02", 9 * 60 + 5, [tote(1)], { heardFrom: "discord" }),
      order("2030-03-02", 18 * 60, [hoodie("L", 1)], { referral: "hoodie-reel-ab12" }),
      order("2030-03-02", 18 * 60 + 30, [hoodie("M", 1), tote(1)], { referral: "old-link-zz99" }),
      order("2030-03-02", 21 * 60, [hoodie("M", 2)]),
    ],
    heardFrom: { instagram: 3, discord: 1, friend: 0, class: 0, email: 0, other: 0, unanswered: 1 },
    referrals: [{ code: "hoodie-reel-ab12", orders: 2 }],
    posts: [
      {
        id: POST_ID,
        publishedAt: "2030-03-02T01:00:00.000Z",
        day: "2030-03-01",
        minute: 17 * 60,
        format: "reel",
        title: "Hoodie reel",
        url: "https://www.instagram.com/reel/abc/",
        refCode: "hoodie-reel-ab12",
        before: 1,
        after: 4,
        windowOpen: false,
        viaLink: 2,
      },
    ],
    ...overrides,
  };
}

function respond(status, body) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body });
}

let calls;
let handlers;

function mockApi(overrides = {}) {
  calls = [];
  handlers = {
    GET: () => respond(200, { status: "success", insights: insights() }),
    ...overrides,
  };
  global.fetch = vi.fn((url, options = {}) => {
    const method = options.method ?? "GET";
    calls.push({ method, url, body: options.body ? JSON.parse(options.body) : undefined });
    return handlers[method](url, options);
  });
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/admin/shop/insights"]}>
      <ShopInsightsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  auth.isAuthenticated = true;
  mockApi();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ShopInsightsPage", () => {
  it("shows totals, the daily table, posts, and checkout answers", async () => {
    renderPage();
    const totals = await screen.findByRole("group", { name: "Totals" });
    expect(within(totals).getByText("Orders").nextSibling).toHaveTextContent("5");
    expect(within(totals).getByText("Items sold").nextSibling).toHaveTextContent("8");
    expect(within(totals).getByText("From tracked links").nextSibling).toHaveTextContent("2");
    expect(within(totals).getByText("Said Instagram").nextSibling).toHaveTextContent("3");

    const table = screen.getByRole("table", { name: "Orders per day" });
    expect(within(table).getByRole("row", { name: "Mar 1 1 2 Post 1" })).toBeInTheDocument();
    expect(within(table).getByRole("row", { name: "Mar 2 4 6" })).toBeInTheDocument();

    const posts = screen.getByRole("region", { name: "Posts" });
    expect(within(posts).getByRole("heading", { name: "Hoodie reel" })).toBeInTheDocument();
    expect(within(posts).getByText("About 4× the 3 days before.")).toBeInTheDocument();
    expect(within(posts).getByRole("link", { name: "View post ↗" })).toHaveAttribute(
      "href",
      "https://www.instagram.com/reel/abc/",
    );
    expect(within(posts).getByDisplayValue(`${window.location.origin}/shop?from=hoodie-reel-ab12`)).toBeInTheDocument();

    const heard = screen.getByRole("list", { name: "How buyers heard about the sale" });
    expect(within(heard).getByText("Instagram").parentElement).toHaveTextContent("3");
    expect(within(heard).getByText("Didn't answer").parentElement).toHaveTextContent("1");
    const labels = within(heard).getAllByRole("listitem").map((row) => row.firstChild.textContent);
    expect(labels[0]).toBe("Instagram");
    expect(labels[1]).toBe("Discord");
    expect(labels.at(-1)).toBe("Didn't answer");
    expect(calls[0]).toMatchObject({ method: "GET", url: "/api/v1/shop/insights?days=30" });
  });

  it("asks for another range and switches the chart to items", async () => {
    renderPage();
    await screen.findByRole("group", { name: "Totals" });
    fireEvent.click(screen.getByRole("button", { name: "90 days" }));
    await waitFor(() => expect(calls.at(-1).url).toBe("/api/v1/shop/insights?days=90"));
    expect(screen.getByRole("button", { name: "90 days" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Items" }));
    expect(screen.getByRole("heading", { name: "Items per day" })).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Items per day" });
    expect(within(table).getByRole("row", { name: "Mar 2 4 6" })).toBeInTheDocument();
  });

  it("shows a day's date and amount when the officer points at it or moves there with the arrow keys", async () => {
    // jsdom has no PointerEvent; a MouseEvent carries the same clientX.
    vi.stubGlobal("PointerEvent", window.PointerEvent ?? MouseEvent);
    renderPage();
    const plot = await screen.findByRole("group", { name: /Orders per day/ });
    plot.getBoundingClientRect = () => ({ left: 0, width: 300, top: 0, height: 260, right: 300, bottom: 260 });

    fireEvent.pointerMove(plot, { clientX: 150 });
    const tooltip = () => plot.querySelector(".shopInsights__tooltip");
    expect(tooltip()).toHaveTextContent("Mar 2");
    expect(tooltip()).toHaveTextContent("4 orders · 6 items");
    expect(tooltip()).toHaveTextContent("Click for details");
    fireEvent.pointerLeave(plot);
    expect(tooltip()).toBeNull();

    fireEvent.keyDown(plot, { key: "Home" });
    expect(tooltip()).toHaveTextContent("Mar 1");
    expect(tooltip()).toHaveTextContent("1 order · 2 items");
    expect(tooltip()).toHaveTextContent("Post 1: Hoodie reel");
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(tooltip()).toHaveTextContent("Mar 3");
    expect(tooltip()).toHaveTextContent("0 orders · 0 items");
    fireEvent.keyDown(plot, { key: "Escape" });
    expect(tooltip()).toBeNull();
  });

  it("opens a day's items on click, and each order only when asked", async () => {
    vi.stubGlobal("PointerEvent", window.PointerEvent ?? MouseEvent);
    renderPage();
    const plot = await screen.findByRole("group", { name: /Orders per day/ });
    plot.getBoundingClientRect = () => ({ left: 0, width: 300, top: 0, height: 260, right: 300, bottom: 260 });

    fireEvent.click(plot, { clientX: 150 });
    const details = screen.getByRole("region", { name: "Mar 2" });
    expect(details).toHaveTextContent("4 orders · 6 items");
    const sold = within(details).getByRole("list", { name: "Items sold" });
    expect(within(sold).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Hoodie (M) ×3",
      "Tote Bag (One Size) ×2",
      "Hoodie (L) ×1",
    ]);
    expect(within(details).queryByRole("list", { name: "Orders this day" })).toBeNull();

    fireEvent.click(within(details).getByRole("button", { name: "Show each order (4)" }));
    const orders = within(details).getByRole("list", { name: "Orders this day" });
    expect(within(orders).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "9:05 AMTote Bag (One Size) ×1Said Discord",
      "6:00 PMHoodie (L) ×1Through the “Hoodie reel” link",
      "6:30 PMHoodie (M) ×1, Tote Bag (One Size) ×1Through tracked link old-link-zz99",
      "9:00 PMHoodie (M) ×2No source given",
    ]);
    expect(within(details).getByRole("button", { name: "Hide each order" })).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(within(details).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region", { name: "Mar 2" })).toBeNull();

    fireEvent.keyDown(plot, { key: "Home" });
    fireEvent.keyDown(plot, { key: "Enter" });
    const first = screen.getByRole("region", { name: "Mar 1" });
    expect(first).toHaveTextContent("Hoodie reel went up at 5:00 PM");
    expect(first).toHaveTextContent("Hoodie (M) ×2");
  });

  it("counts orders by hour, in threes when there are few, and names the busiest hours", async () => {
    vi.stubGlobal("PointerEvent", window.PointerEvent ?? MouseEvent);
    renderPage();
    await screen.findByRole("group", { name: "Totals" });
    fireEvent.click(screen.getByRole("button", { name: "By hour" }));
    expect(screen.getByRole("heading", { name: "Orders by hour of day" })).toBeInTheDocument();

    const table = screen.getByRole("table", { name: "Orders by hour of day" });
    expect(within(table).getAllByRole("row")).toHaveLength(9);
    expect(within(table).getByRole("row", { name: "9 AM–12 PM 1" })).toBeInTheDocument();
    expect(within(table).getByRole("row", { name: "6–9 PM 3" })).toBeInTheDocument();
    expect(within(table).getByRole("row", { name: "9 PM–12 AM 1" })).toBeInTheDocument();
    expect(screen.getByText(/Busiest:/).closest("figcaption")).toHaveTextContent("Busiest: 6–9 PM (3 orders)");

    const plot = screen.getByRole("group", { name: /Orders by hour of day/ });
    fireEvent.keyDown(plot, { key: "End" });
    expect(plot.querySelector(".shopInsights__tooltip")).toHaveTextContent("9 PM–12 AM1 order");
  });

  it("compares posts on one scale and flags posts whose windows overlap", async () => {
    const first = insights().posts[0];
    const second = {
      ...first,
      id: "64b0000000000000000000cc",
      publishedAt: "2030-03-03T01:00:00.000Z",
      title: "Restock story",
      refCode: "restock-story-ef56",
      before: 3,
      after: 2,
      windowOpen: true,
      viaLink: 0,
    };
    mockApi({ GET: () => respond(200, { status: "success", insights: insights({ posts: [first, second] }) }) });
    renderPage();
    const compare = await screen.findByRole("list", { name: "Orders before and after each post" });
    const rows = within(compare).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Hoodie reel");
    expect(rows[0]).toHaveTextContent("1 before, 4 after");
    expect(rows[1]).toHaveTextContent("3 before, 2 after");
    expect(rows[1]).toHaveTextContent("so far");
    expect(screen.getAllByText(/Another post went up within 3 days/)).toHaveLength(2);
  });

  it("leaves out the comparison and overlap note for a single post", async () => {
    renderPage();
    await screen.findByRole("group", { name: "Totals" });
    expect(screen.queryByRole("list", { name: "Orders before and after each post" })).toBeNull();
    expect(screen.queryByText(/Another post went up/)).toBeNull();
  });

  it("logs a post and offers its tracked link to copy", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    handlers.POST = () =>
      respond(201, {
        status: "success",
        post: {
          id: "64b0000000000000000000bb",
          publishedAt: "2030-03-03T18:00:00.000Z",
          format: "story",
          title: "Last call story",
          url: null,
          refCode: "last-call-story-cd34",
        },
      });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Log a post" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "  Last call story " } });
    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "story" } });
    fireEvent.change(screen.getByLabelText("Posted on"), { target: { value: "2030-03-03T10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));

    const link = `${window.location.origin}/shop?from=last-call-story-cd34`;
    expect(await screen.findByDisplayValue(link)).toBeInTheDocument();
    const post = calls.find((call) => call.method === "POST");
    expect(post.url).toBe("/api/v1/shop/insights/posts");
    expect(post.body).toEqual({
      title: "Last call story",
      format: "story",
      publishedAt: new Date("2030-03-03T10:00").toISOString(),
    });
    await waitFor(() => expect(calls.filter((call) => call.method === "GET")).toHaveLength(2));

    const saved = screen.getByText(/is logged/).closest(".shopInsights__saved");
    fireEvent.click(within(saved).getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(link));
    expect(within(saved).getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("shows the server's reason when a post isn't saved", async () => {
    handlers.POST = () => respond(400, { status: "error", message: "A post can't be more than a day in the future." });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Log a post" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Teaser" } });
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A post can't be more than a day in the future.");
  });

  it("deletes a post only after the confirmation", async () => {
    handlers.DELETE = () => respond(200, { status: "success" });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Delete Hoodie reel" }));
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete post", hidden: true }));
    await waitFor(() =>
      expect(calls.find((call) => call.method === "DELETE")?.url).toBe(`/api/v1/shop/insights/posts/${POST_ID}`),
    );
    expect(await screen.findByText("Deleted Hoodie reel.")).toBeInTheDocument();
  });

  it("says when no posts are logged in the range", async () => {
    mockApi({ GET: () => respond(200, { status: "success", insights: insights({ posts: [] }) }) });
    renderPage();
    expect(await screen.findByText(/No posts logged in the last 30 days/)).toBeInTheDocument();
  });

  it.each([
    [401, "Sign in to see insights"],
    [403, "No access to insights"],
    [500, "Insights didn't load"],
  ])("shows the right notice for a %s answer", async (status, heading) => {
    mockApi({ GET: () => respond(status, { status: "error" }) });
    renderPage();
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  });

  it("asks a signed-out visitor to sign in without calling the API", () => {
    auth.isAuthenticated = false;
    renderPage();
    expect(screen.getByRole("heading", { name: "Sign in to see insights" })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("dateTickIndexes", () => {
  it.each([
    [14, [1, 3, 5, 7, 9, 11, 13]],
    [30, [1, 8, 15, 22, 29]],
    [90, [5, 19, 33, 47, 61, 75, 89]],
  ])("labels %i days at an even interval ending on the last day", (count, indexes) => {
    expect(dateTickIndexes(count)).toEqual(indexes);
  });
});

describe("hourBins", () => {
  const at = (minute) => ({ minute });

  it("groups hours in threes below 50 orders", () => {
    const bins = hourBins([at(0), at(179), at(180), at(1439)]);
    expect(bins).toHaveLength(8);
    expect(bins.map((bin) => bin.orders)).toEqual([2, 1, 0, 0, 0, 0, 0, 1]);
  });

  it("uses single hours from 50 orders", () => {
    const bins = hourBins(Array.from({ length: 50 }, (_, index) => at(index * 28)));
    expect(bins).toHaveLength(24);
    expect(bins.reduce((sum, bin) => sum + bin.orders, 0)).toBe(50);
  });
});

describe("binLabel", () => {
  it.each([
    [{ start: 0, end: 180 }, "12–3 AM"],
    [{ start: 540, end: 720 }, "9 AM–12 PM"],
    [{ start: 1080, end: 1260 }, "6–9 PM"],
    [{ start: 1260, end: 1440 }, "9 PM–12 AM"],
    [{ start: 1140, end: 1200 }, "7–8 PM"],
  ])("labels %o", (bin, text) => {
    expect(binLabel(bin)).toBe(text);
  });
});

describe("describeLift", () => {
  it.each([
    [{ before: 0, after: 0, windowOpen: false }, "No orders in the 3 days before or after."],
    [{ before: 0, after: 2, windowOpen: false }, "2 orders after, none before."],
    [{ before: 2, after: 5, windowOpen: false }, "About 2.5× the 3 days before."],
    [{ before: 4, after: 5, windowOpen: false }, "About the same as the 3 days before."],
    [{ before: 6, after: 2, windowOpen: false }, "Fewer than the 3 days before."],
    [{ before: 1, after: 3, windowOpen: true }, "So far, about 3× the 3 days before."],
  ])("describes %o", (counts, text) => {
    expect(describeLift({ ...counts, windowDays: 3 })).toBe(text);
  });
});
