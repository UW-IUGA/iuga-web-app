# Finals Care Bags fundraiser

Shop offers Tier 1 ($6) and Tier 2 ($11). Students browse without signing in, then use the existing authenticated Venmo checkout. Officers use the existing Orders and Pickup screens. The fundraiser has its own catalog ID and SKUs. It cannot create new merch orders or confirm a merch hold. Previous purchases are unchanged.

## Before opening sales

- Confirm the pickup time and place, and publish those details before collecting payment.
- Confirm stock for each tier. Checkout reserves at most 52 Tier 1 and 48 Tier 2 bags (`unitCapFor` in `backend/routes/api/v1/utils/shopHolds.js`); change those counts there if the bags on hand differ.
- Set the approved opening and closing timestamps with a timezone, in ISO 8601 including seconds. Verify the configuration in a test environment that uses a MongoDB replica set.
- Run one end-to-end test order in that environment and confirm it appears in Orders. Verify a concurrent last-unit attempt cannot oversell. Don't use a public preview for payment testing.

## Production launch

The production Jenkins job is manual. Once the release commit is on `main`, a default build opens the finals sale: `OPEN_FINALS_CHECKOUT` is checked and the sale runs from `SHOP_FINALS_OPENS_AT` (December 4, 2026) to `SHOP_FINALS_CLOSES_AT` (December 10, 2026 at 12:00 PM Pacific), the defaults in `prod.jenkinsfile`. To build without the sale, use **Build with Parameters** and uncheck `OPEN_FINALS_CHECKOUT`. Missing, invalid, or backwards dates leave the sale closed.

After deployment, check `/api/v1/shop/catalog` and `/shop` before promoting the link. Confirm the two prices and dates, and check that old orders still appear for officers. The sale window stops new holds at its closing time; unexpired fundraiser holds can still confirm under the existing hold rules. A rollback starts with checkout disabled so a pre-fundraiser image cannot reopen merch. Unchecking the flag closes new checkout and confirmations; preserve officer access for outstanding orders.

The Netlify deploy preview shows the graphics and contents but does not collect money.

## Dev testing

The dev Jenkins job opens the finals sale on every build, from `SHOP_FINALS_OPENS_AT` to `SHOP_FINALS_CLOSES_AT`. The defaults in `dev.jenkinsfile` run from December 4 to December 10, 2026 at 12:00 PM (Pacific), the sale's official close; after that dev's sale closes until the dates change. Change them with **Build with Parameters**. Dev shares the production database, so a test order is a real finals order: it counts against stock and the buyer's limit and appears in Orders. Drop test orders in Orders before launch to return their stock. Orders from the earlier apparel sale are on a different catalog (`fall-2026`) and are not affected.
