import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShopPage from "./Shop";
import { ShopCartProvider } from "../context/ShopCartContext";

const tierOne = { sku: "finals-care-bag-tier-1", name: "Finals Care Bag (Tier 1)", sizes: ["One Size"], unitPriceCents: 600, perStudentLimit: 5 };
const tierTwo = { sku: "finals-care-bag-tier-2", name: "Finals Care Bag (Tier 2)", sizes: ["One Size"], unitPriceCents: 1100, perStudentLimit: 5 };
const merch = { sku: "info-hoodie", name: "Hoodie", sizes: ["S", "M"], unitPriceCents: 3200, perStudentLimit: 5 };
const catalogResponse = (overrides = {}) => ({
    ok: true,
    json: async () => ({
        status: "success",
        catalog: {
            catalogId: "finals-care-bags-2026",
            catalogVersion: "finals-care-bags-2026-v1",
            saleState: "open",
            items: [tierOne, tierTwo],
            ...overrides,
        },
    }),
});

beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => catalogResponse());
});

afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
});

function renderShop() {
    render(
        <MemoryRouter initialEntries={["/shop"]}>
            <div id="shop-cart-slot" />
            <ShopCartProvider><ShopPage /></ShopCartProvider>
        </MemoryRouter>,
    );
}

async function cardFor(name) {
    return (await screen.findByRole("heading", { name, exact: true })).closest("article");
}

test("shows only the two fundraiser bags, with a readable description and the catalog price", async () => {
    fetch.mockResolvedValue(catalogResponse({ items: [merch, tierOne, { ...tierTwo, unitPriceCents: 1200 }] }));
    renderShop();
    expect(screen.getByRole("heading", { level: 1, name: "Finals Care Bags" })).toBeVisible();
    const one = within(await cardFor("Finals Care Bag (Tier 1)"));
    const two = within(await cardFor("Finals Care Bag (Tier 2)"));
    expect(await one.findByText("$6.00")).toBeVisible();
    expect(one.getByText(/ramen/i)).toBeVisible();
    expect(two.getByText("$12.00")).toBeVisible();
    expect(two.getByText(/eye mask/i)).toBeVisible();
    expect(screen.queryByText("Hoodie")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Choose size" })).not.toBeInTheDocument();
});

test("adds the fixed-option bag to the shared cart and lets the student adjust quantity", async () => {
    renderShop();
    const one = within(await cardFor("Finals Care Bag (Tier 1)"));
    fireEvent.click(await one.findByRole("button", { name: "Add to cart" }));
    expect(await screen.findByRole("button", { name: "Cart, 1 item" })).toBeVisible();
    expect(one.getByRole("status")).toHaveTextContent("1 in your cart");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(one.getByRole("button", { name: "View cart" })).toHaveFocus();
    fireEvent.click(one.getByRole("button", { name: "Increase Finals Care Bag (Tier 1)" }));
    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toBeVisible();
    expect(one.getByRole("status")).toHaveTextContent("2 in your cart");
    expect(JSON.parse(sessionStorage.getItem("iuga_shop_cart"))).toEqual([{ sku: tierOne.sku, size: "One Size", quantity: 2 }]);
});

test("shows the bags without a purchase action when the sale is closed", async () => {
    fetch.mockResolvedValue(catalogResponse({ saleState: "closed" }));
    renderShop();
    expect(await screen.findByText(/orders are closed/i)).toBeVisible();
    expect(await cardFor("Finals Care Bag (Tier 1)")).toBeVisible();
    expect(screen.getByRole("link", { name: "iuga@uw.edu" })).toHaveAttribute("href", "mailto:iuga@uw.edu");
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
});

test("does not turn a stale merch catalog into a buyable fundraiser", async () => {
    fetch.mockResolvedValue(catalogResponse({ catalogId: "fall-2026", items: [merch] }));
    renderShop();
    expect(await screen.findByText(/ordering is unavailable/i)).toBeVisible();
    expect(screen.queryByText("Hoodie")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
});

test("keeps the art and contents visible when the catalog fails and reloads live prices", async () => {
    fetch.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
    renderShop();
    expect(await screen.findByText(/ordering is unavailable/i)).toBeVisible();
    expect(await cardFor("Finals Care Bag (Tier 1)")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(await screen.findAllByRole("button", { name: "Add to cart" })).toHaveLength(2);
});

test("the cart uses a dedicated thumbnail for each bag rather than the wide promo art", async () => {
    renderShop();
    const one = within(await cardFor("Finals Care Bag (Tier 1)"));
    fireEvent.click(await one.findByRole("button", { name: "Add to cart" }));
    const viewCart = one.getByRole("button", { name: "View cart" });
    // Pointer clicks need not focus the clicked button (for example, Safari).
    screen.getByRole("button", { name: "Cart, 1 item" }).focus();
    fireEvent.click(viewCart);
    const dialog = await screen.findByRole("dialog", { name: "Your cart (1)" });
    expect(within(dialog).getByRole("button", { name: "Close cart" })).toHaveFocus();
    const thumbnail = dialog.querySelector("img");
    expect(thumbnail).toHaveAttribute("src", expect.stringContaining("finals-care-bag-tier-1-thumb.webp"));
    expect(thumbnail).toHaveAttribute("width", "64");
    expect(thumbnail).not.toHaveAttribute("loading", "lazy");
    expect(within(dialog).getAllByRole("button", { name: /Remove Finals Care Bag/ })).toHaveLength(1);
    expect(within(dialog).getByText("$6.00", { selector: ".shopCartDropdown__subtotal strong" })).toBeVisible();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(dialog).not.toBeInTheDocument();
    expect(viewCart).toHaveFocus();
});
