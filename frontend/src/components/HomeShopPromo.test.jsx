import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HomeShopPromo from "./HomeShopPromo";

const cart = vi.hoisted(() => ({ catalog: null, ensureCatalog: vi.fn() }));
vi.mock("../context/ShopCartContext", () => ({ useShopCart: () => cart }));

const openSale = {
    catalogId: "finals-care-bags-2026",
    catalogVersion: "finals-care-bags-2026-v1",
    saleState: "open",
    closesAt: "2099-12-10T12:00:00-08:00",
    items: [
        { sku: "finals-care-bag-tier-1", unitPriceCents: 600 },
        { sku: "finals-care-bag-tier-2", unitPriceCents: 1100 },
    ],
};
const pickup = {
    location: "MGH 4th floor",
    room: "iLounge (416)",
    slots: [
        { date: "2099-12-07", startMinute: 720, endMinute: 960 },
        { date: "2099-12-10", startMinute: 720, endMinute: 960 },
    ],
};

function mockPickup(body, ok = true) {
    return vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok, json: async () => body });
}

function renderPromo() {
    return render(<MemoryRouter><HomeShopPromo /></MemoryRouter>);
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe("HomeShopPromo", () => {
    it("features both care bags with the server's prices, their contents, and the real deadline", async () => {
        cart.catalog = openSale;
        mockPickup({ status: "success", pickup });
        renderPromo();

        const section = screen.getByRole("region", { name: "Finals Week Survival Kits" });
        expect(within(section).getByText("Limited time")).toBeInTheDocument();
        expect(within(section).getByText("IUGA fundraiser")).toBeInTheDocument();
        expect(within(section).getByText(/Ends \w{3}, Dec 10 at 12 PM or while supplies last\./)).toBeInTheDocument();
        const tierOne = within(section).getByRole("link", { name: /Finals Care Bag \(Tier 1\).*\$6\.00/ });
        expect(tierOne).toHaveAttribute("href", "/shop");
        expect(tierOne).toHaveTextContent("Celsius, ramen, two tea bags, chips, and a pop-it keychain.");
        expect(within(section).getByRole("link", { name: /Finals Care Bag \(Tier 2\).*\$11\.00/ })).toBeInTheDocument();
        expect(within(section).getByRole("link", { name: /Shop care bags/ })).toHaveAttribute("href", "/shop");
        expect(cart.ensureCatalog).toHaveBeenCalled();
    });

    it("shows where and when to pick up, worded like the poster", async () => {
        cart.catalog = openSale;
        mockPickup({ status: "success", pickup });
        renderPromo();

        expect(await screen.findByText("MON, 12/7 & THU, 12/10 · 12–4PM")).toBeInTheDocument();
        expect(screen.getByText(/MGH 4th floor, iLounge \(416\)/)).toBeInTheDocument();
    });

    it("leaves pickup out when officers have not set a schedule", async () => {
        cart.catalog = openSale;
        const api = mockPickup({ status: "success", pickup: { location: "", room: "", slots: [] } });
        renderPromo();

        await vi.waitFor(() => expect(api).toHaveBeenCalledWith("/api/v1/shop/pickup"));
        expect(screen.queryByText("Pickup")).not.toBeInTheDocument();
    });

    it("leaves the home page unchanged while the sale is closed", () => {
        cart.catalog = { ...openSale, saleState: "closed" };
        const api = mockPickup({});
        const { container } = renderPromo();
        expect(container).toBeEmptyDOMElement();
        expect(api).not.toHaveBeenCalled();
    });
});
