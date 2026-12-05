import { FINALS_CATALOG_ID, openFinalsSale, saleEndsText, salePricesText } from "./finalsPromo";

const NOW = Date.parse("2026-12-05T12:00:00-08:00");
const sale = {
    catalogId: FINALS_CATALOG_ID,
    saleState: "open",
    closesAt: "2026-12-11T23:59:59-08:00",
    items: [{ unitPriceCents: 1100 }, { unitPriceCents: 600 }],
};

describe("finals sale promotion", () => {
    it("promotes only an open finals sale whose closing time is still ahead", () => {
        expect(openFinalsSale(sale, NOW)).toBe(sale);
        expect(openFinalsSale({ ...sale, saleState: "closed" }, NOW)).toBeNull();
        expect(openFinalsSale({ ...sale, catalogId: "fall-2026" }, NOW)).toBeNull();
        expect(openFinalsSale({ ...sale, closesAt: null }, NOW)).toBeNull();
        expect(openFinalsSale(sale, Date.parse(sale.closesAt))).toBeNull();
        expect(openFinalsSale(null, NOW)).toBeNull();
    });

    it("words the real deadline in Pacific time and the server's prices cheapest first", () => {
        const closesAt = "2026-12-10T12:00:00-08:00";
        expect(saleEndsText(closesAt, NOW)).toBe("Ends Thu, Dec 10 at 12 PM");
        expect(saleEndsText(closesAt, Date.parse("2026-12-09T09:00:00-08:00"))).toBe("Ends tomorrow at 12 PM");
        expect(saleEndsText(closesAt, Date.parse("2026-12-10T08:00:00-08:00"))).toBe("Ends today at 12 PM");
        expect(saleEndsText("2026-12-11T23:59:59-08:00", NOW)).toBe("Ends Fri, Dec 11 at 11:59 PM");
        expect(salePricesText(sale)).toBe("$6 & $11");
    });
});
