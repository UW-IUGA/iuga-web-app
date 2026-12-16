import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayKeys, minuteOfDay, readStoredPost, summarizeInsights } from "../routes/api/v1/utils/shopInsights.js";

// Noon Pacific on March 10, 2030.
const NOW_MS = Date.parse("2030-03-10T19:00:00Z");
const HOUR = 60 * 60 * 1000;

function purchase(iso, overrides = {}) {
  return {
    confirmedAt: new Date(iso),
    status: "paid",
    lines: [{ quantity: 1 }],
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
        purchase("2030-03-09T07:30:00Z", { lines: [{ quantity: 2 }, { quantity: 1 }] }), // 11:30pm Mar 8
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
        { _id: "p1", postedAt: new Date(posted), kind: "reel", title: "Hoodie drop", url: null, refCode: "reel-a1b2" },
        { _id: "p0", postedAt: new Date("2030-01-01T19:00:00Z"), kind: "post", title: "Old", url: null, refCode: "old-0000" },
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
      postedAt: new Date(posted).toISOString(),
      day: "2030-03-08",
      minute: 11 * 60,
      kind: "reel",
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

  describe("reading a post stored with old names, new names or both", () => {
    const at = new Date("2030-03-08T19:00:00Z");
    const later = new Date("2030-03-09T19:00:00Z");
    const fields = { _id: "p1", title: "Hoodie drop", url: null, refCode: "reel-a1b2" };

    it("reads a post that has only the old names", () => {
      assert.deepEqual(readStoredPost({ ...fields, kind: "reel", postedAt: at }), { ...fields, format: "reel", publishedAt: at });
    });

    it("reads a post that has only the new names", () => {
      assert.deepEqual(readStoredPost({ ...fields, format: "story", publishedAt: at }), { ...fields, format: "story", publishedAt: at });
    });

    it("reads a post that has both, when they agree", () => {
      const post = { ...fields, kind: "reel", postedAt: at, format: "reel", publishedAt: at };
      assert.deepEqual(readStoredPost(post), { ...fields, format: "reel", publishedAt: at });
    });

    it("keeps the old values when the two disagree, since older code still writes only those", () => {
      const post = { ...fields, kind: "reel", postedAt: at, format: "post", publishedAt: later };
      assert.deepEqual(readStoredPost(post), { ...fields, format: "reel", publishedAt: at });
    });

    it("lists a post saved with only the new names under the keys the page reads", () => {
      const summary = summarizeInsights({
        nowMs: NOW_MS,
        days: 14,
        posts: [{ ...fields, format: "story", publishedAt: at }],
        purchases: [],
      });
      assert.deepEqual(
        summary.posts.map(({ id, postedAt, kind }) => ({ id, postedAt, kind })),
        [{ id: "p1", postedAt: at.toISOString(), kind: "story" }],
      );
    });
  });
});
