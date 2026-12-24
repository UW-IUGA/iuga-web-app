import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";
import {
  createPost,
  deletePost,
  getDropInsights,
} from "../routes/api/v1/utils/shopInsights.js";

// Runs only against a real MongoDB. Start one with
// scripts/start-replica-set-mongodb.sh and pass SHOP_REPLSET_URI.
const uri = process.env.SHOP_REPLSET_URI;
const run = uri ? describe : describe.skip;

const NOW_MS = Date.parse("2030-03-10T19:00:00Z");
const officerId = new mongoose.Types.ObjectId();

run("shop insights posts on MongoDB", () => {
  let connection;
  let models;

  before(async () => {
    connection = await mongoose
      .createConnection(uri, { dbName: `shop_insights_${Date.now()}` })
      .asPromise();
    // Registered under their stored names, reached through the names the app uses.
    models = {
      PromotionalPost: connection.model("PromotionalPosts", schemas.PromotionalPost),
      Order: connection.model("Orders", schemas.Order),
    };
    await models.PromotionalPost.init();
  });

  beforeEach(async () => {
    await models.PromotionalPost.deleteMany({});
    await models.Order.deleteMany({});
  });

  after(async () => {
    await connection.dropDatabase();
    await connection.close();
  });

  it("stores the publication time and format without duplicate fields", async () => {
    const publishedAt = new Date("2030-03-07T18:00:00Z");
    const post = await createPost(models, {
      publishedAt,
      format: "post",
      title: "Hoodie drop",
      url: null,
      createdBy: officerId,
    });
    const stored = await models.PromotionalPost.findById(post._id).lean();
    assert.deepEqual(
      {
        kind: stored.kind,
        format: stored.format,
        postedAt: stored.postedAt,
        publishedAt: stored.publishedAt,
      },
      { kind: undefined, format: "post", postedAt: undefined, publishedAt },
    );
  });

  it("keeps each drop's orders and posts apart, and lists both drops", async () => {
    const order = (dropId, confirmedAt, status = "paid") => ({
      holdId: new mongoose.Types.ObjectId(),
      userId: new mongoose.Types.ObjectId(),
      catalog: { id: dropId, version: "v1" },
      payment: { status, venmo: "example-student" },
      lines: [{ sku: "hoodie", name: "Hoodie", size: "M", qty: 1, unitPriceCents: 4000 }],
      totalCents: 4000,
      confirmedAt: new Date(confirmedAt),
      attribution: { heardFrom: "friend" },
    });
    await models.Order.create([
      order("popup-a", "2030-02-01T20:00:00Z"),
      order("popup-a", "2030-03-01T20:00:00Z"),
      order("popup-b", "2030-03-01T20:00:00Z"),
      order("popup-b", "2030-03-05T20:00:00Z", "pending"),
      order("popup-b", "2030-03-06T20:00:00Z", "refunded"),
      order("all-dropped", "2030-03-07T20:00:00Z", "not_paid"),
    ]);
    const post = (title, publishedAt) =>
      createPost(models, { publishedAt: new Date(publishedAt), format: "post", title, url: null, createdBy: officerId });
    await post("Popup A teaser", "2030-01-20T20:00:00Z");
    await post("Popup B restock", "2030-03-03T20:00:00Z");

    const activeCatalog = { catalogId: "between-sales", name: null, opensAt: null, closesAt: null };
    const read = (dropId) => getDropInsights(models, { dropId, activeCatalog, nowMs: NOW_MS });

    const latest = await read();
    assert.deepEqual(latest.drops.map(({ id }) => id), ["popup-b", "popup-a"]);
    assert.equal(latest.summary.drop.id, "popup-b");
    assert.deepEqual(latest.summary.totals, { orders: 2, units: 2, salesCents: 8000 });
    assert.equal(latest.summary.heardFrom.friend, 2);
    assert.deepEqual(latest.summary.posts.map(({ title }) => title), ["Popup B restock"]);

    const earlier = await read("popup-a");
    assert.equal(earlier.summary.totals.orders, 2);
    assert.deepEqual(earlier.summary.posts.map(({ title }) => title), ["Popup A teaser"]);

    await assert.rejects(read("all-dropped"), { status: 404 });
  });

  it("has no summary before anything has been on sale", async () => {
    const activeCatalog = { catalogId: "between-sales", name: null, opensAt: null, closesAt: null };
    assert.deepEqual(await getDropInsights(models, { activeCatalog, nowMs: NOW_MS }), { drops: [], summary: null });
  });

  it("logs posts, counts paid orders placed through a link, then removes one post", async () => {
    const earlier = await createPost(models, {
      publishedAt: new Date("2030-03-05T18:00:00Z"),
      format: "story",
      title: "Sizes are up",
      url: null,
      createdBy: officerId,
    });
    const post = await createPost(models, {
      publishedAt: new Date("2030-03-09T18:00:00Z"),
      format: "reel",
      title: "Hoodie drop!",
      url: null,
      createdBy: officerId,
    });
    assert.match(post.refCode, /^hoodie-drop-[0-9a-f]{4}$/);

    const order = (status) => ({
      holdId: new mongoose.Types.ObjectId(),
      userId: new mongoose.Types.ObjectId(),
      catalog: { id: "fall-merch", version: "v1" },
      payment: { status, venmo: "example-student" },
      lines: [
        {
          sku: "hoodie",
          name: "Hoodie",
          size: "M",
          qty: 1,
          unitPriceCents: 4000,
        },
      ],
      totalCents: 4000,
      confirmedAt: new Date("2030-03-09T20:00:00Z"),
      attribution: { refCode: post.refCode },
    });
    // A dropped order through the same link is not counted.
    await models.Order.create([order("paid"), order("not_paid")]);

    const activeCatalog = { catalogId: "between-sales", name: null, opensAt: null, closesAt: null };
    const { summary } = await getDropInsights(models, { activeCatalog, nowMs: NOW_MS });
    assert.deepEqual(
      summary.posts.map(({ title, refCode, viaLink }) => ({
        title,
        refCode,
        viaLink,
      })),
      [
        { title: "Sizes are up", refCode: earlier.refCode, viaLink: 0 },
        { title: "Hoodie drop!", refCode: post.refCode, viaLink: 1 },
      ],
    );

    await deletePost(models, { postId: post._id });
    const remaining = await getDropInsights(models, { activeCatalog, nowMs: NOW_MS });
    assert.deepEqual(
      remaining.summary.posts.map(({ title }) => title),
      ["Sizes are up"],
    );
    await assert.rejects(deletePost(models, { postId: post._id }), {
      status: 404,
    });
  });
});
