import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { shopPostsSchema, shopPurchasesSchema } from "../schemas/schemas.js";
import {
  createPost,
  deletePost,
  getInsights,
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
      PromotionalPost: connection.model("ShopPosts", shopPostsSchema),
      ShopPurchases: connection.model("ShopPurchases", shopPurchasesSchema),
    };
    await models.PromotionalPost.init();
  });

  beforeEach(async () => {
    await models.PromotionalPost.deleteMany({});
    await models.ShopPurchases.deleteMany({});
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
      catalogId: "fall-merch",
      catalogVersion: "v1",
      venmoUsername: "example-student",
      lines: [
        {
          sku: "hoodie",
          name: "Hoodie",
          size: "M",
          quantity: 1,
          unitPriceCents: 4000,
        },
      ],
      totalCents: 4000,
      status,
      confirmedAt: new Date("2030-03-09T20:00:00Z"),
      referral: post.refCode,
    });
    // A dropped order through the same link is not counted.
    await models.ShopPurchases.create([order("paid"), order("not_paid")]);

    const insights = await getInsights(models, { days: 14, nowMs: NOW_MS });
    assert.deepEqual(
      insights.posts.map(({ title, refCode, viaLink }) => ({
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
    const remaining = await getInsights(models, { days: 14, nowMs: NOW_MS });
    assert.deepEqual(
      remaining.posts.map(({ title }) => title),
      ["Sizes are up"],
    );
    await assert.rejects(deletePost(models, { postId: post._id }), {
      status: 404,
    });
  });
});
