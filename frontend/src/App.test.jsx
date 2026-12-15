/*
 * Purpose: The site chrome around each route: public pages keep the site navbar and footer, and the
 *          officer admin pages replace them with their own admin bar. Admin pages live under /admin
 *          and follow the site's light or dark theme.
 * Authentication/Authorization Requirements: Auth and site chrome are stubbed; requests are intercepted.
 * Expected Request Information: A starting route.
 * Expected Response Information: Which chrome is rendered.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

vi.mock("./runtime", () => ({ isProduction: true, apiBaseUrl: "" }));
const auth = vi.hoisted(() => ({ can: () => false }));
vi.mock("./context/AuthContext", () => ({ useAuthContext: () => auth }));
vi.mock("./pages/MemberRoles", () => ({ default: () => <h1>Roles</h1> }));
vi.mock("./layouts/Navbar", () => ({
  default: () => <nav aria-label="Site navigation" />,
}));
vi.mock("./layouts/Footer", () => ({
  default: () => <footer>Site footer</footer>,
}));
vi.mock("./components/ShopMaintenanceBanner", () => ({
  default: () => <p>Shop notice</p>,
}));
vi.mock("./components/FinalsPromoBar", () => ({ default: () => null }));
vi.mock("./components/HomeShopPromo", () => ({ default: () => null }));
vi.mock("./context/ShopCartContext", () => ({
  ShopCartProvider: ({ children }) => children,
}));
vi.mock("./pages/Shop", () => ({ default: () => <h1>Shop</h1> }));
vi.mock("./pages/ShopOrders", () => ({ default: () => <h1>Orders</h1> }));
vi.mock("./pages/ShopPickup", () => ({ default: () => <h1>Pickup</h1> }));
vi.mock("./pages/RecruitmentCampaigns", () => ({ default: () => <h1>Campaigns</h1> }));

beforeEach(() => {
  auth.can = (permission) => permission === "shop.purchases.review";
  vi.spyOn(global, "fetch").mockResolvedValue({ json: async () => [] });
});

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});

it("does not request event data when opening the shop", () => {
  renderAt("/shop");
  const requestedEvents = global.fetch.mock.calls.some(([url]) =>
    url.startsWith("/api/v1/events/"),
  );
  expect(requestedEvents).toBe(false);
});

it("keeps the site navbar, shop notice, and footer on public pages", () => {
  renderAt("/shop");

  expect(screen.getByRole("heading", { name: "Shop" })).toBeInTheDocument();
  expect(
    screen.getByRole("navigation", { name: "Site navigation" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Shop notice")).toBeInTheDocument();
  expect(screen.getByText("Site footer")).toBeInTheDocument();
});

it("shows the admin Orders page without the site navbar, shop notice, or footer", () => {
  renderAt("/admin/shop/orders");

  expect(screen.getByRole("heading", { name: "Orders" })).toBeInTheDocument();
  expect(
    screen.queryByRole("navigation", { name: "Site navigation" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Shop notice")).not.toBeInTheDocument();
  expect(screen.queryByText("Site footer")).not.toBeInTheDocument();
});

it("shows the admin Pickup page without the site navbar, shop notice, or footer", () => {
  renderAt("/admin/shop/pickup");

  expect(screen.getByRole("heading", { name: "Pickup" })).toBeInTheDocument();
  expect(
    screen.queryByRole("navigation", { name: "Site navigation" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Shop notice")).not.toBeInTheDocument();
  expect(screen.queryByText("Site footer")).not.toBeInTheDocument();
});

it("shows the admin Campaigns page without the site navbar, shop notice, or footer", () => {
  auth.can = (permission) => permission === "recruitment.manage";
  renderAt("/admin/recruitment/campaigns");

  expect(screen.getByRole("heading", { name: "Campaigns" })).toBeInTheDocument();
  expect(
    screen.queryByRole("navigation", { name: "Site navigation" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Site footer")).not.toBeInTheDocument();
});

it("opens the admin area on Pickup for shop fulfillment", () => {
  renderAt("/admin");

  expect(screen.getByRole("heading", { name: "Pickup" })).toBeInTheDocument();
  expect(
    screen.queryByRole("navigation", { name: "Site navigation" }),
  ).not.toBeInTheDocument();
});

it("opens Campaigns for an officer who only manages recruitment", () => {
  auth.can = (permission) => permission === "recruitment.manage";
  renderAt("/admin");

  expect(screen.getByRole("heading", { name: "Campaigns" })).toBeInTheDocument();
});

it("opens Roles for a manager without Shop access", () => {
  auth.can = (permission) => permission === "users.roles.manage";
  renderAt("/admin");

  expect(screen.getByRole("heading", { name: "Roles" })).toBeInTheDocument();
});

it("sends an unknown admin address to the admin home instead of an empty page", () => {
  renderAt("/admin/shop/unknown");

  expect(screen.getByRole("heading", { name: "Pickup" })).toBeInTheDocument();
});

it("no longer serves the officer pages at their old /shop paths", () => {
  renderAt("/shop/orders");

  expect(
    screen.queryByRole("heading", { name: "Orders" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("navigation", { name: "Site navigation" }),
  ).toBeInTheDocument();
});

it("lets public pages follow the site's dark theme", () => {
  document.documentElement.dataset.theme = "dark";
  renderAt("/shop");

  expect(
    screen.getByRole("heading", { name: "Shop" }).closest("[data-theme]"),
  ).toBe(document.documentElement);
});

it("lets the admin pages follow the site's dark theme", () => {
  document.documentElement.dataset.theme = "dark";
  renderAt("/admin/shop/orders");

  expect(
    screen.getByRole("heading", { name: "Orders" }).closest("[data-theme]"),
  ).toBe(document.documentElement);
});
