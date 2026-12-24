/*
 * Purpose: Officer Insights page behavior: loading a drop, switching drops, logging a
 *          post and copying its tracked link, deleting a post through the confirmation, the plain-words
 *          comparison of orders before and after a post, and the sign-in, access, and failure states.
 * Authentication/Authorization Requirements: Auth and the insights API are mocked; no live orders.
 * Expected Request Information: Officer clicks and form entries, and the insights API responses.
 * Expected Response Information: Totals, the chart's data table, post cards, the requests sent.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShopInsightsPage, { describeLift } from "./ShopInsights";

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

const FALL = { id: "fall-2030", name: "Fall Collection", opensAt: "2030-03-01T08:00:00.000Z", closesAt: "2030-03-04T07:00:00.000Z" };
const CARE_BAGS = { id: "care-bags", name: "Care bags", opensAt: "2030-01-05T08:00:00.000Z", closesAt: "2030-01-06T07:00:00.000Z" };
const NOBODY = { instagram: 0, discord: 0, friend: 0, class: 0, email: 0, other: 0, unanswered: 0 };

function summary(overrides = {}) {
  return {
    drop: FALL,
    windowDays: 3,
    daily: [
      { date: "2030-03-01", orders: 1 },
      { date: "2030-03-02", orders: 4 },
      { date: "2030-03-03", orders: 0 },
    ],
    totals: { orders: 5, units: 8, salesCents: 21200 },
    products: [
      { sku: "hoodie", name: "Hoodie", units: 6, sizes: [{ size: "M", units: 5 }, { size: "L", units: 1 }] },
      { sku: "tote", name: "Tote Bag", units: 2, sizes: [{ size: "One Size", units: 2 }] },
    ],
    heardFrom: { ...NOBODY, instagram: 3, discord: 1, unanswered: 1 },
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

const careBagsSummary = summary({
  drop: CARE_BAGS,
  daily: [{ date: "2030-01-05", orders: 2 }],
  totals: { orders: 2, units: 2, salesCents: 3000 },
  products: [{ sku: "bag", name: "Care bag", units: 2, sizes: [{ size: "One Size", units: 2 }] }],
  heardFrom: { ...NOBODY, unanswered: 2 },
  posts: [],
});

function answerWith(shown) {
  return () => respond(200, { status: "success", drops: [FALL, CARE_BAGS].map(({ id, name }) => ({ id, name })), summary: shown });
}

function respond(status, body) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body });
}

let calls;
let handlers;

function mockApi(overrides = {}) {
  calls = [];
  handlers = {
    GET: (url) => answerWith(url.endsWith("?drop=care-bags") ? careBagsSummary : summary())(),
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
  it("opens on the drop the server chooses, with its dates, totals, posts, and checkout answers", async () => {
    renderPage();
    const totals = await screen.findByRole("group", { name: "Totals" });
    expect(calls[0]).toMatchObject({ method: "GET", url: "/api/v1/shop/insights" });
    expect(screen.getByRole("combobox", { name: "Drop" })).toHaveDisplayValue("Fall Collection");
    expect(screen.getByText("Mar 1 to Mar 3, 2030")).toBeInTheDocument();
    expect(within(totals).getByText("Orders").nextSibling).toHaveTextContent("5");
    expect(within(totals).getByText("Items sold").nextSibling).toHaveTextContent("8");
    expect(within(totals).getByText("Sales").nextSibling).toHaveTextContent("$212.00");
    expect(screen.getByRole("table", { name: "Orders since opening" })).toBeInTheDocument();
    expect(within(totals).getByText("From tracked links").nextSibling).toHaveTextContent("2");

    const posts = screen.getByRole("region", { name: "Posts" });
    expect(within(posts).getByRole("heading", { name: "Hoodie reel" })).toBeInTheDocument();
    expect(within(posts).getByText("About 4× the 3 days before.")).toBeInTheDocument();
    expect(within(posts).getByRole("link", { name: "View post ↗" })).toHaveAttribute(
      "href",
      "https://www.instagram.com/reel/abc/",
    );
    expect(within(posts).getByDisplayValue(`${window.location.origin}/shop?from=hoodie-reel-ab12`)).toBeInTheDocument();

    const heard = screen.getByRole("list", { name: "How buyers heard about the sale" });
    const labels = within(heard).getAllByRole("listitem").map((row) => row.firstChild.textContent);
    expect(labels[0]).toBe("Instagram");
    expect(labels[1]).toBe("Discord");
    expect(labels.at(-1)).toBe("Didn't answer");
  });

  it("switches to another drop", async () => {
    renderPage();
    fireEvent.change(await screen.findByRole("combobox", { name: "Drop" }), { target: { value: "care-bags" } });
    expect(await screen.findByText("Jan 5, 2030")).toBeInTheDocument();
    expect(calls.at(-1).url).toBe("/api/v1/shop/insights?drop=care-bags");
    expect(screen.getByRole("combobox", { name: "Drop" })).toHaveDisplayValue("Care bags");
    expect(screen.getByRole("list", { name: "What sold" })).toHaveTextContent("Care bag");
    expect(screen.queryByText("Hoodie")).toBeNull();
  });

  it("keeps the current drop on screen when another one doesn't load", async () => {
    renderPage();
    const picker = await screen.findByRole("combobox", { name: "Drop" });
    handlers.GET = () => respond(500, { status: "error" });
    fireEvent.change(picker, { target: { value: "care-bags" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Care bags didn't load. This is still Fall Collection.");
    expect(picker).toHaveDisplayValue("Fall Collection");
    expect(screen.getByRole("list", { name: "What sold" })).toHaveTextContent("Hoodie");
  });

  it("says when a drop has no orders yet, and when nothing has been on sale", async () => {
    handlers.GET = answerWith(
      summary({ totals: { orders: 0, units: 0, salesCents: 0 }, products: [], posts: [], heardFrom: NOBODY }),
    );
    renderPage();
    expect(await screen.findByText(/No orders yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log a post" })).toBeInTheDocument();
    cleanup();

    handlers.GET = () => respond(200, { status: "success", drops: [], summary: null });
    renderPage();
    expect(await screen.findByRole("heading", { name: "No drops yet" })).toBeInTheDocument();
  });

  it("compares posts on one scale and flags posts whose windows overlap", async () => {
    const first = summary().posts[0];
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
    handlers.GET = answerWith(summary({ posts: [first, second] }));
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
    expect(screen.getByText(/It counts for another drop/)).toBeInTheDocument();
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

  it("says when no posts count for the drop", async () => {
    handlers.GET = answerWith(summary({ posts: [] }));
    renderPage();
    expect(await screen.findByText(/No posts logged for Fall Collection/)).toBeInTheDocument();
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

  it("says when insights don't load right after signing in", async () => {
    auth.isAuthenticated = false;
    handlers.GET = () => respond(500, { status: "error" });
    const { rerender } = render(<MemoryRouter><ShopInsightsPage /></MemoryRouter>);
    auth.isAuthenticated = true;
    rerender(<MemoryRouter><ShopInsightsPage /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Insights didn't load" })).toBeInTheDocument();
  });

  it("keeps the drop on screen when a reload for a changed account fails", async () => {
    const { rerender } = render(<MemoryRouter><ShopInsightsPage /></MemoryRouter>);
    await screen.findByRole("group", { name: "Totals" });
    handlers.GET = () => respond(500, { status: "error" });
    auth.user = { ...auth.user };
    rerender(<MemoryRouter><ShopInsightsPage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("This drop didn't refresh");
    expect(screen.getByRole("group", { name: "Totals" })).toBeInTheDocument();
  });

  it("asks a signed-out visitor to sign in without calling the API", () => {
    auth.isAuthenticated = false;
    renderPage();
    expect(screen.getByRole("heading", { name: "Sign in to see insights" })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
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
