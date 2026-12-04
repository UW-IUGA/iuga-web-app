import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ShopPage from "./Shop";
import { ShopCartProvider } from "../context/ShopCartContext";
import { shopProducts } from "../assets/data/ShopData";
import { publicCatalog } from "../../../backend/routes/api/v1/utils/shopCatalog";
import { shopCatalog } from "../../../backend/test/shopCatalogFixture";
import infoHoodie from "../assets/shop/info-hoodie.png";
import infoCrewneck from "../assets/shop/info-crewneck.png";
import infoBaseballTee from "../assets/shop/info-baseball-tee.png";
import infoToteBag from "../assets/shop/info-tote-bag.png";

beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
        ok: true,
        json: async () => ({
            status: "success",
            catalog: publicCatalog(shopCatalog, Date.parse("2026-10-01T00:00:00.000Z")),
        }),
    });
});

afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
});

test("loads the shop with canonical catalog products and their real images", async () => {
    const imagesBySku = {
        "info-hoodie": infoHoodie,
        "info-crewneck": infoCrewneck,
        "info-baseball-tee": infoBaseballTee,
        "info-tote-bag": infoToteBag,
    };

    expect(shopProducts.map(({ sku, name }) => ({ sku, name }))).toEqual(
        shopCatalog.items.map(({ sku, name }) => ({ sku, name })),
    );

    render(
        <MemoryRouter initialEntries={["/shop"]}>
            <ShopCartProvider><ShopPage /></ShopCartProvider>
        </MemoryRouter>,
    );

    for (const { sku, name } of shopCatalog.items) {
        expect(await screen.findByRole("heading", { name, exact: true })).toBeInTheDocument();
        expect(screen.getByRole("img", { name: `${name} product mockup` })).toHaveAttribute("src", imagesBySku[sku]);
    }
});

test("shows a browse-only storefront with pickup help when sales are closed", async () => {
    fetch.mockResolvedValue({
        ok: true,
        json: async () => ({ status: "success", catalog: publicCatalog(shopCatalog, Date.parse(shopCatalog.closesAt)) }),
    });
    render(
        <MemoryRouter initialEntries={["/shop"]}>
            <ShopCartProvider><ShopPage /></ShopCartProvider>
        </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { level: 1, name: "Orders are now closed" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "iuga@uw.edu" })).toHaveAttribute("href", "mailto:iuga@uw.edu");
    expect(screen.getByRole("heading", { name: "Hoodie", exact: true })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Choose size" })).not.toBeInTheDocument();
});

test("keeps a saved cart and says orders are closed, without a date, in the bag", async () => {
    const cart = [{ sku: "info-tote-bag", size: "One Size", quantity: 1 }];
    sessionStorage.setItem("iuga_shop_cart", JSON.stringify(cart));
    fetch.mockResolvedValue({
        ok: true,
        json: async () => ({
            status: "success",
            catalog: { ...publicCatalog(shopCatalog, Date.parse("2026-10-01T00:00:00.000Z")), saleState: "closed" },
        }),
    });
    render(
        <MemoryRouter initialEntries={["/shop"]}>
            <div id="shop-cart-slot" />
            <ShopCartProvider><ShopPage /></ShopCartProvider>
        </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "Cart, 1 item" }));
    const dropdown = document.getElementById("shop-cart-dropdown");
    expect(within(dropdown).getByText("Orders are closed.")).toBeInTheDocument();
    expect(within(dropdown).queryByText(/ended/)).not.toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem("iuga_shop_cart"))).toEqual(cart);
});

test("shows each product's material on its card", async () => {
    render(
        <MemoryRouter initialEntries={["/shop"]}>
            <ShopCartProvider><ShopPage /></ShopCartProvider>
        </MemoryRouter>,
    );

    const materialOf = async (name) => {
        const card = (await screen.findByRole("heading", { name, exact: true })).closest("article");
        return within(card).getByText("Material").nextElementSibling.textContent;
    };

    expect(await materialOf("Hoodie")).toBe("50/50 cotton/polyester");
    expect(await materialOf("Crewneck")).toBe("60/40 cotton/polyester");
    expect(await materialOf("Baseball Tee")).toBe("90/10 cotton/polyester");
    expect(await materialOf("Tote Bag")).toBe("60/40 recycled cotton/polyester");
});

test("keeps old sized items non-purchasable", async () => {
    render(
        <MemoryRouter initialEntries={["/shop"]}>
            <ShopCartProvider><ShopPage /></ShopCartProvider>
        </MemoryRouter>,
    );
    const card = (await screen.findByRole("heading", { name: "Hoodie" })).closest("article");
    expect(within(card).queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
});
