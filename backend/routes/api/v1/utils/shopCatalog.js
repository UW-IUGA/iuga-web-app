/*
Purpose: Define the active catalog for IUGA shop drops and provide pure
         helpers for sale state calculation, public catalog projection, cart validation,
         and checkout session expiration.

Authentication/Authorization Requirements: N/A (pure utility module, not a route)

Expected Request Information: N/A
Expected Response Information: N/A

Note on Pricing & Sale Window:
Unit prices are the full amounts due, with no added tax. A validated launch window is
required before checkout can open. Buyers never supply prices.
*/

import { createHash } from "node:crypto";
import { DEFAULT_PER_STUDENT_LIMIT } from "./shopHolds.js";
import { limitFor } from "./shopLimits.js";

const FUNDRAISER_ITEMS = Object.freeze([
  Object.freeze({
    sku: "finals-care-bag-tier-1",
    name: "Finals Care Bag (Tier 1)",
    sizes: Object.freeze(["One Size"]),
    unitPriceCents: 600,
  }),
  Object.freeze({
    sku: "finals-care-bag-tier-2",
    name: "Finals Care Bag (Tier 2)",
    sizes: Object.freeze(["One Size"]),
    unitPriceCents: 1100,
  }),
]);

// Require a timezone so the deployed clock cannot move a sale between environments.
function configuredTime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value ?? "")) {
    return null;
  }
  const day = value.slice(0, 10);
  const midnight = new Date(`${day}T00:00:00Z`);
  if (!Number.isFinite(midnight.valueOf()) || midnight.toISOString().slice(0, 10) !== day) {
    return null;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

/*
 * @behavior Identify what a buyer is agreeing to purchase, so a cart built from outdated products can be refused.
 *           Sale dates are left out so extending a sale does not refuse carts that are already open.
 * @returns the same version for the same products, and a different one when any product changes
 */
export function catalogVersionFor({ catalogId, currency, items }) {
  const products = items.map(({ sku, name, sizes, unitPriceCents }) => ({ sku, name, sizes, unitPriceCents }));
  const fingerprint = createHash("sha256").update(JSON.stringify({ currency, products })).digest("hex").slice(0, 12);
  return `${catalogId}-${fingerprint}`;
}

export function loadFundraiserCatalog(env = process.env) {
  const opensAt = configuredTime(env.SHOP_FINALS_OPENS_AT);
  const closesAt = configuredTime(env.SHOP_FINALS_CLOSES_AT);
  const hasSaleWindow = opensAt && closesAt && opensAt < closesAt;
  const products = { catalogId: "finals-care-bags-2026", currency: "usd", items: FUNDRAISER_ITEMS };
  return Object.freeze({
    ...products,
    catalogVersion: catalogVersionFor(products),
    opensAt: hasSaleWindow ? opensAt : null,
    closesAt: hasSaleWindow ? closesAt : null,
  });
}

/*
 * @behavior Determine whether the catalog sale window is scheduled, open, or closed.
 * @param catalog — catalog definition containing opensAt and closesAt ISO date strings
 * @param nowMs — current timestamp in milliseconds
 * @returns "scheduled" | "open" | "closed"
 */
export function saleStateAt(catalog, nowMs) {
  const opensAt = Date.parse(catalog.opensAt);
  const closesAt = Date.parse(catalog.closesAt);
  if (!Number.isFinite(opensAt) || !Number.isFinite(closesAt) || closesAt <= opensAt) {
    return "closed";
  }
  if (nowMs < opensAt) {
    return "scheduled";
  }
  if (nowMs >= closesAt) {
    return "closed";
  }
  return "open";
}

/*
 * @behavior Project the catalog into its public representation including current sale state.
 * @param catalog — catalog definition
 * @param nowMs — current timestamp in milliseconds
 * @param limits — limits snapshot from currentLimits ({ defaultLimit, perSku }); defaults to the code default
 * @returns public catalog object with catalogId, catalogVersion, currency, opensAt, closesAt, saleState, and items
 */
export function publicCatalog(catalog, nowMs, limits = { defaultLimit: DEFAULT_PER_STUDENT_LIMIT, perSku: new Map() }) {
  return {
    catalogId: catalog.catalogId,
    catalogVersion: catalog.catalogVersion,
    currency: catalog.currency,
    opensAt: catalog.opensAt,
    closesAt: catalog.closesAt,
    saleState: saleStateAt(catalog, nowMs),
    items: catalog.items.map((item) => ({
      sku: item.sku,
      name: item.name,
      sizes: [...item.sizes],
      unitPriceCents: item.unitPriceCents,
      perStudentLimit: limitFor(limits, item.sku),
    })),
  };
}

/*
 * @behavior Calculate checkout session expiration time in Unix seconds.
 *           Caps at 23 hours from current time or 30 minutes after sale close,
 *           whichever is sooner.
 * @param catalog — catalog definition containing closesAt ISO string
 * @param nowMs — current timestamp in milliseconds
 * @returns integer Unix timestamp in seconds
 */
export function expiresAtSeconds(catalog, nowMs) {
  const twentyThreeHoursMs = nowMs + 23 * 3600 * 1000;
  const closeGraceMs = Date.parse(catalog.closesAt) + 30 * 60 * 1000;
  return Math.floor(Math.min(twentyThreeHoursMs, closeGraceMs) / 1000);
}

/*
 * @behavior Validate the client's cart and resolve it into priced order lines.
 *           A line is one product in one size with a quantity, for example 2 Hoodies in size M.
 *           The client sends one entry per product + size it wants. When the same sku and size
 *           arrives more than once (for example, two separate "hoodie, size M" entries), those
 *           entries are merged into a single line whose quantity is their sum. So a cart never
 *           carries two lines for the same product and size: adding another hoodie raises the
 *           quantity to 2 instead of creating a second line. Also enforces the provider's
 *           per-line and total amount limits.
 * @param catalog — catalog definition containing items list
 * @param items — raw cart items array from client request
 *           Clients send `quantity`; resolved lines use the stored name `qty`.
 * @returns { ok: true, lines: [{ sku, name, size, qty, unitPriceCents }] } | { ok: false, message: string }
 */
export function resolveCartLines(catalog, items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    return { ok: false, message: "Cart must contain between 1 and 100 items." };
  }

  const catalogItemsBySku = new Map(catalog.items.map((i) => [i.sku, i]));
  const consolidatedLines = new Map();

  for (const entry of items) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return { ok: false, message: "Each cart item must be an object." };
    }
    if (typeof entry.sku !== "string" || entry.sku.trim() === "") {
      return { ok: false, message: "Item sku must be a non-empty string." };
    }
    if (typeof entry.size !== "string" || entry.size.trim() === "") {
      return { ok: false, message: "Item size must be a non-empty string." };
    }
    if (!Number.isSafeInteger(entry.quantity) || entry.quantity < 1) {
      return { ok: false, message: "Item quantity must be a positive integer." };
    }
    const item = catalogItemsBySku.get(entry.sku);
    if (!item) {
      return { ok: false, message: `Item with sku "${entry.sku}" was not found in catalog.` };
    }
    if (!item.sizes.includes(entry.size)) {
      return {
        ok: false,
        message: `Size "${entry.size}" is not available for ${item.name} (${item.sku}).`,
      };
    }
    const lineKey = `${entry.sku}:::${entry.size}`;
    const existing = consolidatedLines.get(lineKey);
    if (existing) {
      const summedQuantity = existing.qty + entry.quantity;
      if (!Number.isSafeInteger(summedQuantity) || summedQuantity < 1) {
        return {
          ok: false,
          message: `Consolidated quantity for ${item.name} (${entry.size}) exceeds safe limits.`,
        };
      }
      existing.qty = summedQuantity;
    } else {
      consolidatedLines.set(lineKey, {
        sku: item.sku,
        name: item.name,
        size: entry.size,
        qty: entry.quantity,
        unitPriceCents: item.unitPriceCents,
      });
    }
  }

  const lines = Array.from(consolidatedLines.values());

  const MAX_AMOUNT_CENTS = 99999999;
  let cartTotalCents = 0;
  for (const line of lines) {
    const lineTotal = line.unitPriceCents * line.qty;
    if (lineTotal > MAX_AMOUNT_CENTS) {
      return {
        ok: false,
        message: `Line total for ${line.name} (${line.size}) exceeds provider maximum limit.`,
      };
    }
    cartTotalCents += lineTotal;
    if (cartTotalCents > MAX_AMOUNT_CENTS) {
      return {
        ok: false,
        message: "Cart total exceeds provider maximum limit.",
      };
    }
  }

  return { ok: true, lines };
}
