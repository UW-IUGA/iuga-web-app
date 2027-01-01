import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShopPage from "./Shop";
import { ShopCartProvider } from "../context/ShopCartContext";
import { DISCORD_INVITE_URL } from "../utils/discordInvite";

const merch = { sku: "info-hoodie", name: "Hoodie", sizes: ["S", "M"], unitPriceCents: 3200, perStudentLimit: 5 };
const catalogResponse = (overrides = {}) => ({
    ok: true,
    json: async () => ({
        status: "success",
        catalog: {
            catalogId: "finals-care-bags-2026",
            catalogVersion: "finals-care-bags-2026-v1",
            saleState: "closed",
            items: [],
            ...overrides,
        },
    }),
});

beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => catalogResponse());
});

afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    localStorage.clear();
});

function renderShop(path = "/shop") {
    render(
        <MemoryRouter initialEntries={[path]}>
            <div id="shop-cart-slot" />
            <ShopCartProvider><ShopPage /></ShopCartProvider>
        </MemoryRouter>,
    );
}

test("says the shop is closed and points to Discord for the next drop", () => {
    renderShop();
    expect(screen.getByRole("heading", { level: 1, name: "Past drops" })).toBeVisible();
    expect(screen.getByText(/The shop is closed until the next one/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Join the IUGA Discord" })).toHaveAttribute("href", DISCORD_INVITE_URL);
});

test("lists the past drop with its dates and materials but no prices or purchase controls", () => {
    renderShop();
    const drop = within(screen.getByRole("region", { name: "Fall Collection 2026" }));
    expect(drop.getByText("October 13").closest("p")).toHaveTextContent("On sale October 13 to December 1, 2026");
    for (const name of ["Hoodie", "Crewneck", "Baseball Tee", "Tote Bag"]) {
        expect(drop.getByRole("heading", { name })).toBeVisible();
    }
    expect(drop.getByText("50/50 cotton/polyester")).toBeVisible();
    expect(screen.queryByText(/\$\d/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
});

test("no finals care bags appear on the page", () => {
    renderShop();
    expect(screen.queryByText(/care bag/i)).not.toBeInTheDocument();
});

test("still explains a canceled checkout to a student returning from payment", () => {
    renderShop("/shop?checkout=canceled");
    expect(screen.getByText("Checkout canceled. Your items are still in your cart.")).toBeVisible();
});

test.each([false, true])("hides the navbar cart while the shop is closed (saved items: %s)", async (hasSavedItems) => {
    if (hasSavedItems) {
        sessionStorage.setItem("iuga_shop_cart", JSON.stringify([
            { sku: merch.sku, size: "M", quantity: 1 },
        ]));
        fetch.mockResolvedValue(catalogResponse({ items: [merch] }));
    }

    await act(async () => { renderShop(); });
    expect(screen.queryByRole("button", { name: /cart/i })).not.toBeInTheDocument();
});

test("enables the navbar cart while a sale is open", async () => {
    fetch.mockResolvedValue(catalogResponse({ saleState: "open", items: [merch] }));
    renderShop();
    expect(await screen.findByRole("button", { name: "Shopping cart, empty" })).toBeEnabled();
});
