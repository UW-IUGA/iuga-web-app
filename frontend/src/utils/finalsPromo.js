/*
 * Purpose: Decide when the finals care bag sale may be promoted outside the shop, and word its deadline.
 * Expected Request Information: The public shop catalog from GET /api/v1/shop/catalog.
 * Expected Response Information: The open fundraiser catalog, or null when there is nothing honest to promote.
 */

import { formatCents } from "./shopFormat";

export const FINALS_CATALOG_ID = "finals-care-bags-2026";

const PROMO_DATE = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "America/Los_Angeles",
});

// Promote only while the server says the sale is open and its real closing time is still ahead.
export function openFinalsSale(catalog, nowMs = Date.now()) {
    if (catalog?.catalogId !== FINALS_CATALOG_ID || catalog.saleState !== "open") return null;
    const closesAtMs = Date.parse(catalog.closesAt);
    if (!Number.isFinite(closesAtMs) || closesAtMs <= nowMs) return null;
    return catalog;
}

const PACIFIC_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" });
const DAY_MS = 24 * 60 * 60 * 1000;

// "Ends today" and "Ends tomorrow" only when true in Pacific time; otherwise the date itself.
export function saleEndsText(closesAt, nowMs = Date.now()) {
    const closes = new Date(closesAt);
    const closingDay = PACIFIC_DAY.format(closes);
    if (closingDay === PACIFIC_DAY.format(new Date(nowMs))) return "Ends today";
    if (closingDay === PACIFIC_DAY.format(new Date(nowMs + DAY_MS))) return "Ends tomorrow";
    return `Ends ${PROMO_DATE.format(closes)}`;
}

// "$6 & $11", from the server's prices, cheapest first.
export function salePricesText(catalog) {
    const prices = [...new Set((catalog?.items ?? []).map((item) => item.unitPriceCents))]
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
    return prices.map((cents) => formatCents(cents).replace(/\.00$/, "")).join(" & ");
}
