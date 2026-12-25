import { pastDrops } from "./PastDropsData";

vi.mock("./ShopData", async (importOriginal) => {
    const { shopProducts } = await importOriginal();
    return { shopProducts: [...shopProducts, { sku: "info-hat", name: "Hat" }] };
});

test("a product added for a later drop does not join an earlier one", () => {
    const fall = pastDrops.find((drop) => drop.id === "fall-2026");
    expect(fall.products.map((product) => product.sku)).toEqual([
        "info-hoodie",
        "info-crewneck",
        "info-baseball-tee",
        "info-tote-bag",
    ]);
});
