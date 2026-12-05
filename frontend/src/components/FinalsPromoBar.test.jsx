import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import FinalsPromoBar from "./FinalsPromoBar";

const cart = vi.hoisted(() => ({ catalog: null, ensureCatalog: vi.fn() }));
vi.mock("../context/ShopCartContext", () => ({ useShopCart: () => cart }));

const openSale = {
    catalogId: "finals-care-bags-2026",
    catalogVersion: "finals-care-bags-2026-v1",
    saleState: "open",
    closesAt: "2099-12-10T12:00:00-08:00",
    items: [{ unitPriceCents: 600 }, { unitPriceCents: 1100 }],
};

function renderAt(path) {
    return render(<MemoryRouter initialEntries={[path]}><FinalsPromoBar /></MemoryRouter>);
}

afterEach(() => {
    cleanup();
    sessionStorage.clear();
    cart.ensureCatalog.mockReset();
});

describe("FinalsPromoBar", () => {
    it("announces the open sale with its prices, real end date, and a link to the shop", () => {
        cart.catalog = openSale;
        renderAt("/");

        const bar = screen.getByRole("complementary", { name: "Limited-time sale" });
        expect(bar).toHaveTextContent("Limited time");
        expect(bar).toHaveTextContent("Finals Care Bags, $6 & $11.");
        expect(bar).toHaveTextContent(/Ends \w{3}, Dec 10 at 12 PM\./);
        expect(screen.getByRole("link", { name: /Get yours/ })).toHaveAttribute("href", "/shop");
    });

    it("shows nothing while the sale is closed", () => {
        cart.catalog = { ...openSale, saleState: "closed" };
        renderAt("/");
        expect(screen.queryByRole("complementary", { name: "Limited-time sale" })).not.toBeInTheDocument();
    });

    it("stays out of the way on shop and admin pages", () => {
        cart.catalog = openSale;
        renderAt("/shop/checkout/abc");
        expect(screen.queryByRole("complementary", { name: "Limited-time sale" })).not.toBeInTheDocument();
        cleanup();
        renderAt("/admin/shop/orders");
        expect(screen.queryByRole("complementary", { name: "Limited-time sale" })).not.toBeInTheDocument();
    });

    it("stays dismissed for the rest of the visit", () => {
        cart.catalog = openSale;
        renderAt("/");
        fireEvent.click(screen.getByRole("button", { name: "Dismiss sale announcement" }));
        expect(screen.queryByRole("complementary", { name: "Limited-time sale" })).not.toBeInTheDocument();

        cleanup();
        renderAt("/events");
        expect(screen.queryByRole("complementary", { name: "Limited-time sale" })).not.toBeInTheDocument();
    });
});
