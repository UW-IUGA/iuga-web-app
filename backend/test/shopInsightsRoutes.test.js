import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createShopRouter } from "../routes/api/v1/controllers/shop.js";
import { shopCatalog } from "./shopCatalogFixture.js";
import { ShopInsightsError } from "../routes/api/v1/utils/shopInsights.js";
import { makeTestApi, roleAssignmentsGranting } from "./testApi.js";

const OFFICER_ID = "64b0000000000000000000aa";
const POST_ID = "64b0000000000000000000cc";
const NOW_MS = Date.parse("2030-03-10T19:00:00Z");
const officer = { isAuthenticated: true, userId: OFFICER_ID };

function fakeInsightsStore(results = {}) {
  const calls = [];
  const merged = {
    getInsights: { days: 30, windowDays: 3, daily: [], totals: { orders: 0, units: 0 }, heardFrom: {}, referrals: [], posts: [] },
    getDropInsights: { drops: [{ id: "fall-2026", name: "Fall Collection" }], summary: { totals: { orders: 17 } } },
    createPost: {
      _id: POST_ID,
      publishedAt: new Date("2030-03-08T19:00:00Z"),
      format: "reel",
      title: "Hoodie drop",
      url: "https://www.instagram.com/reel/abc/",
      refCode: "hoodie-drop-a1b2",
      createdBy: OFFICER_ID,
    },
    deletePost: undefined,
    ...results,
  };
  const method = (name) => async (_models, args) => {
    calls.push({ name, args });
    if (merged[name] instanceof Error) throw merged[name];
    return merged[name];
  };
  return { calls, getInsights: method("getInsights"), getDropInsights: method("getDropInsights"), createPost: method("createPost"), deletePost: method("deletePost") };
}

async function setup({ store = fakeInsightsStore(), permissions = ["shop.purchases.review"] } = {}) {
  const api = await makeTestApi({
    router: createShopRouter({ catalog: shopCatalog, now: () => NOW_MS, insightsStore: store }),
    mountPath: "/api/v1/shop",
    models: { RoleAssignment: roleAssignmentsGranting(permissions) },
    session: officer,
  });
  return { api, store };
}

describe("shop insights routes", () => {
  let api;
  let store;

  before(async () => {
    ({ api, store } = await setup());
  });

  after(async () => {
    await api.close();
  });

  it("reads one drop, choosing it when none is named, privately", async () => {
    const response = await api.request("GET", "/api/v1/shop/insights");
    assert.equal(response.status, 200);
    assert.equal(response.headers["cache-control"], "private, no-store");
    assert.deepEqual(response.body.drops, [{ id: "fall-2026", name: "Fall Collection" }]);
    assert.deepEqual(response.body.summary, { totals: { orders: 17 } });
    assert.deepEqual(store.calls.at(-1), {
      name: "getDropInsights",
      args: { dropId: undefined, activeCatalog: shopCatalog, nowMs: NOW_MS },
    });

    await api.request("GET", "/api/v1/shop/insights?drop=fall-2026");
    assert.equal(store.calls.at(-1).args.dropId, "fall-2026");
  });

  it("refuses a malformed drop before reading anything, and says when a drop doesn't exist", async () => {
    const before = store.calls.length;
    for (const query of ["drop=", "drop[$ne]=x", "drop=a&drop=b"]) {
      const response = await api.request("GET", `/api/v1/shop/insights?${query}`);
      assert.equal(response.status, 400, query);
      assert.equal(response.body.message, "Choose one drop.");
    }
    assert.equal(store.calls.length, before);

    const missing = await setup({ store: fakeInsightsStore({ getDropInsights: new ShopInsightsError(404, "Drop not found.") }) });
    try {
      const response = await missing.api.request("GET", "/api/v1/shop/insights?drop=nope");
      assert.equal(response.status, 404);
      assert.equal(response.body.message, "Drop not found.");
    } finally {
      await missing.api.close();
    }
  });

  it("still reads the offered day ranges", async () => {
    assert.equal((await api.request("GET", "/api/v1/shop/insights?days=90")).status, 200);
    assert.equal(store.calls.at(-1).args.days, 90);
    const before = store.calls.length;
    assert.equal((await api.request("GET", "/api/v1/shop/insights?days=7")).status, 400);
    assert.equal(store.calls.length, before);
  });

  it("logs a post with its officer and returns its tracked-link code", async () => {
    const response = await api.request("POST", "/api/v1/shop/insights/posts", {
      publishedAt: "2030-03-08T19:00:00.000Z",
      format: "reel",
      title: "  Hoodie drop ",
      url: "https://www.instagram.com/reel/abc/",
    });
    assert.equal(response.status, 201);
    assert.deepEqual(response.body.post, {
      id: POST_ID,
      publishedAt: "2030-03-08T19:00:00.000Z",
      format: "reel",
      title: "Hoodie drop",
      url: "https://www.instagram.com/reel/abc/",
      refCode: "hoodie-drop-a1b2",
    });
    assert.deepEqual(store.calls.at(-1).args, {
      publishedAt: new Date("2030-03-08T19:00:00.000Z"),
      format: "reel",
      title: "Hoodie drop",
      url: "https://www.instagram.com/reel/abc/",
      createdBy: OFFICER_ID,
    });
  });

  it("refuses an incomplete or unsafe post without saving it", async () => {
    const good = { publishedAt: "2030-03-08T19:00:00.000Z", format: "reel", title: "Drop" };
    const cases = [
      [{ ...good, publishedAt: "soon" }, "Enter when the post went up."],
      [{ ...good, publishedAt: "2030-03-20T19:00:00.000Z" }, "A post can't be more than a day in the future."],
      [{ ...good, format: "tiktok" }, "Choose reel, post, story, or other."],
      [{ ...good, title: "   " }, "Give the post a name of 1 to 80 characters."],
      [{ ...good, url: "javascript:alert(1)" }, "Enter the post's link starting with https://, or leave it blank."],
    ];
    const before = store.calls.length;
    for (const [body, message] of cases) {
      const response = await api.request("POST", "/api/v1/shop/insights/posts", body);
      assert.equal(response.status, 400);
      assert.equal(response.body.message, message);
    }
    assert.equal(store.calls.length, before);
  });

  it("deletes a post, and says when it is gone", async () => {
    assert.equal((await api.request("DELETE", `/api/v1/shop/insights/posts/${POST_ID}`)).status, 200);
    assert.deepEqual(store.calls.at(-1), { name: "deletePost", args: { postId: POST_ID } });
    assert.equal((await api.request("DELETE", "/api/v1/shop/insights/posts/not-an-id")).status, 404);

    const missing = await setup({ store: fakeInsightsStore({ deletePost: new ShopInsightsError(404, "Post not found.") }) });
    try {
      const response = await missing.api.request("DELETE", `/api/v1/shop/insights/posts/${POST_ID}`);
      assert.equal(response.status, 404);
      assert.equal(response.body.message, "Post not found.");
    } finally {
      await missing.api.close();
    }
  });

  it("is closed to officers without order review access", async () => {
    const other = await setup({ permissions: ["events.finance.manage"] });
    try {
      assert.equal((await other.api.request("GET", "/api/v1/shop/insights")).status, 403);
      assert.equal(other.store.calls.length, 0);
    } finally {
      await other.api.close();
    }
  });
});
