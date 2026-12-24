import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayKeys, minuteOfDay, summarizeDrop, summarizeInsights } from "../routes/api/v1/utils/shopInsights.js";

// Noon Pacific on March 10, 2030.
const NOW_MS = Date.parse("2030-03-10T19:00:00Z");
const HOUR = 60 * 60 * 1000;

function purchase(iso, overrides = {}) {
  return {
    confirmedAt: new Date(iso),
    status: "paid",
    lines: [{ qty: 1 }],
    referral: null,
    heardFrom: null,
    ...overrides,
  };
}

describe("shop insights summary", () => {
  it("lists Pacific calendar days, oldest first, ending today", () => {
    assert.deepEqual(dayKeys(NOW_MS, 3), ["2030-03-08", "2030-03-09", "2030-03-10"]);
    // 11pm Pacific is still that day, though it is the next day in UTC.
    assert.deepEqual(dayKeys(Date.parse("2030-03-11T06:30:00Z"), 1), ["2030-03-10"]);
  });

  it("counts orders and units per Pacific day, leaving out dropped orders and days outside the range", () => {
    const summary = summarizeInsights({
      nowMs: NOW_MS,
      days: 14,
      posts: [],
      purchases: [
        purchase("2030-03-09T07:30:00Z", { lines: [{ qty: 2 }, { qty: 1 }] }), // 11:30pm Mar 8
        purchase("2030-03-09T18:00:00Z"),
        purchase("2030-03-09T18:30:00Z", { status: "not_paid" }),
        purchase("2030-03-09T19:00:00Z", { status: "refunded" }),
        purchase("2030-02-01T19:00:00Z"),
      ],
    });
    assert.equal(summary.daily.length, 14);
    assert.deepEqual(summary.daily.find((day) => day.date === "2030-03-08"), { date: "2030-03-08", orders: 1, units: 3 });
    assert.deepEqual(summary.daily.find((day) => day.date === "2030-03-09"), { date: "2030-03-09", orders: 2, units: 2 });
    assert.deepEqual(summary.totals, { orders: 3, units: 5 });
  });

  it("tallies checkout answers and tracked links in the range", () => {
    const summary = summarizeInsights({
      nowMs: NOW_MS,
      days: 14,
      posts: [],
      purchases: [
        purchase("2030-03-09T18:00:00Z", { heardFrom: "instagram", referral: "reel-a1b2" }),
        purchase("2030-03-09T18:10:00Z", { heardFrom: "instagram", referral: "reel-a1b2" }),
        purchase("2030-03-09T18:20:00Z", { heardFrom: "friend", referral: "story-c3d4" }),
        purchase("2030-03-09T18:30:00Z"),
      ],
    });
    assert.deepEqual(summary.heardFrom, {
      instagram: 2, discord: 0, friend: 1, class: 0, email: 0, other: 0, unanswered: 1,
    });
    assert.deepEqual(summary.referrals, [
      { code: "reel-a1b2", orders: 2 },
      { code: "story-c3d4", orders: 1 },
    ]);
  });

  it("compares the three days before and after each post in the range, and marks a window still open", () => {
    const posted = Date.parse("2030-03-08T19:00:00Z");
    const summary = summarizeInsights({
      nowMs: NOW_MS,
      days: 14,
      linkOrders: { "reel-a1b2": 7 },
      posts: [
        { _id: "p1", publishedAt: new Date(posted), format: "reel", title: "Hoodie drop", url: null, refCode: "reel-a1b2" },
        { _id: "p0", publishedAt: new Date("2030-01-01T19:00:00Z"), format: "post", title: "Old", url: null, refCode: "old-0000" },
      ],
      purchases: [
        purchase(new Date(posted - 80 * HOUR).toISOString()), // outside the window before
        purchase(new Date(posted - 2 * HOUR).toISOString()),
        purchase(new Date(posted + 1 * HOUR).toISOString()),
        purchase(new Date(posted + 20 * HOUR).toISOString()),
        purchase(new Date(posted + 30 * HOUR).toISOString(), { status: "not_paid" }),
      ],
    });
    assert.deepEqual(summary.posts, [{
      id: "p1",
      publishedAt: new Date(posted).toISOString(),
      day: "2030-03-08",
      minute: 11 * 60,
      format: "reel",
      title: "Hoodie drop",
      url: null,
      refCode: "reel-a1b2",
      before: 1,
      after: 2,
      windowOpen: true,
      viaLink: 7,
    }]);
    assert.deepEqual(summary.times, [
      { day: "2030-03-05", minute: 3 * 60, units: 1, items: [{ name: null, size: null, quantity: 1 }], referral: null, heardFrom: null },
      { day: "2030-03-08", minute: 9 * 60, units: 1, items: [{ name: null, size: null, quantity: 1 }], referral: null, heardFrom: null },
      { day: "2030-03-08", minute: 12 * 60, units: 1, items: [{ name: null, size: null, quantity: 1 }], referral: null, heardFrom: null },
      { day: "2030-03-09", minute: 7 * 60, units: 1, items: [{ name: null, size: null, quantity: 1 }], referral: null, heardFrom: null },
    ]);
  });

  it("places each order at its Pacific minute of the day, through daylight saving changes", () => {
    assert.equal(minuteOfDay(Date.parse("2030-03-08T19:00:00Z")), 11 * 60);
    assert.equal(minuteOfDay(Date.parse("2030-07-08T19:00:00Z")), 12 * 60);
    assert.equal(minuteOfDay(Date.parse("2030-07-08T06:59:00Z")), 23 * 60 + 59);
  });
});

describe("one drop's summary", () => {
  // Open October 30 to November 3, 2026: daylight saving ends on November 1.
  const drop = {
    id: "fall",
    name: "Fall",
    opensAt: "2026-10-30T07:00:00.000Z",
    closesAt: "2026-11-04T07:00:00.000Z",
  };
  const AFTER_CLOSE_MS = Date.parse("2026-12-01T20:00:00Z");
  const line = (sku, name, size, qty = 1) => ({ sku, name, size, qty });
  const order = (iso, overrides = {}) =>
    purchase(iso, { totalCents: 3000, lines: [line("hoodie", "Hoodie", "M")], ...overrides });
  const summarize = (overrides = {}) => summarizeDrop({ drop, orders: [], posts: [], nowMs: AFTER_CLOSE_MS, ...overrides });

  it("counts paid and pending orders, their items, and their dollars, but not dropped or refunded ones", () => {
    const summary = summarize({
      orders: [
        order("2026-10-30T20:00:00Z", { totalCents: 6200, lines: [line("hoodie", "Hoodie", "M", 2), line("tote", "Tote Bag", "One Size")] }),
        order("2026-10-31T20:00:00Z", { status: "pending" }),
        order("2026-10-31T21:00:00Z", { status: "not_paid" }),
        order("2026-10-31T22:00:00Z", { status: "refunded" }),
      ],
    });
    assert.deepEqual(summary.totals, { orders: 2, units: 4, salesCents: 9200 });
  });

  it("lists every Pacific day from opening to closing, through the end of daylight saving", () => {
    const summary = summarize({ orders: [order("2026-11-02T07:30:00Z")] }); // 11:30pm Nov 1
    assert.deepEqual(summary.daily, [
      { date: "2026-10-30", orders: 0 },
      { date: "2026-10-31", orders: 0 },
      { date: "2026-11-01", orders: 1 },
      { date: "2026-11-02", orders: 0 },
      { date: "2026-11-03", orders: 0 },
    ]);
  });

  it("stops at today while the drop is open", () => {
    const summary = summarize({ nowMs: Date.parse("2026-10-31T20:00:00Z") });
    assert.deepEqual(summary.daily.map(({ date }) => date), ["2026-10-30", "2026-10-31"]);
  });

  it("stretches the days to include an order placed outside the sale dates", () => {
    const summary = summarize({ orders: [order("2026-10-28T20:00:00Z"), order("2026-11-05T20:00:00Z")] });
    assert.equal(summary.daily.at(0).date, "2026-10-28");
    assert.equal(summary.daily.at(-1).date, "2026-11-05");
    assert.equal(summary.daily.reduce((sum, day) => sum + day.orders, 0), summary.totals.orders);
  });

  it("ranks what sold, with each product's sizes from smallest to largest", () => {
    const summary = summarize({
      orders: [
        order("2026-10-30T20:00:00Z", { lines: [line("tote", "Tote Bag", "One Size"), line("hoodie", "Hoodie", "XL")] }),
        order("2026-10-30T21:00:00Z", { lines: [line("hoodie", "Hoodie", "S", 2), line("hoodie", "Hoodie", "M")] }),
      ],
    });
    assert.deepEqual(summary.products, [
      { sku: "hoodie", name: "Hoodie", units: 4, sizes: [{ size: "S", units: 2 }, { size: "M", units: 1 }, { size: "XL", units: 1 }] },
      { sku: "tote", name: "Tote Bag", units: 1, sizes: [{ size: "One Size", units: 1 }] },
    ]);
  });

  it("compares each post and its tracked link with counted orders, and tallies checkout answers", () => {
    const post = { _id: "p1", publishedAt: new Date("2026-10-31T19:00:00Z"), format: "reel", title: "Reel", refCode: "reel-a1b2" };
    const summary = summarize({
      posts: [post],
      orders: [
        order("2026-10-30T20:00:00Z", { heardFrom: "friend" }),
        order("2026-10-31T20:00:00Z", { referral: "reel-a1b2" }),
        order("2026-11-01T20:00:00Z", { referral: "reel-a1b2", status: "refunded" }),
      ],
    });
    const [{ before, after, viaLink, windowOpen }] = summary.posts;
    assert.deepEqual({ before, after, viaLink, windowOpen }, { before: 1, after: 1, viaLink: 1, windowOpen: false });
    assert.equal(summary.heardFrom.friend, 1);
    assert.equal(summary.heardFrom.unanswered, 1);
  });
});
