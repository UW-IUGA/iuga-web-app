import { shopProducts } from "./ShopData";

const productsBySku = (skus) => skus.map((sku) => shopProducts.find((product) => product.sku === sku));

// Dates match PAST_DROPS in backend/shop/drops.js. The name adds the year so drops from different years stay apart.
export const pastDrops = [
    {
        id: "fall-2026",
        name: "Fall Collection 2026",
        opened: "2026-10-13",
        closed: "2026-12-01",
        products: productsBySku(["info-hoodie", "info-crewneck", "info-baseball-tee", "info-tote-bag"]),
    },
];
