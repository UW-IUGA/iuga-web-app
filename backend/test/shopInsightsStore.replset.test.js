import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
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

  after(async () => {
    await connection.dropDatabase();
    await connection.close();
  });

  it("logs a post, counts an order placed through its link, then removes it", async () => {
    const post = await createPost(models, {
      postedAt: new Date("2030-03-09T18:00:00Z"),
      kind: "reel",
      title: "Hoodie drop!",
      url: null,
      createdBy: officerId,
    });
    assert.match(post.refCode, /^hoodie-drop-[0-9a-f]{4}$/);

    await models.ShopPurchases.create({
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
      status: "paid",
      confirmedAt: new Date("2030-03-09T20:00:00Z"),
      referral: post.refCode,
    });

    const insights = await getInsights(models, { days: 14, nowMs: NOW_MS });
    assert.deepEqual(
      insights.posts.map(({ title, refCode, viaLink }) => ({
        title,
        refCode,
        viaLink,
      })),
      [{ title: "Hoodie drop!", refCode: post.refCode, viaLink: 1 }],
    );

    await deletePost(models, { postId: post._id });
    assert.deepEqual(
      (await getInsights(models, { days: 14, nowMs: NOW_MS })).posts,
      [],
    );
    await assert.rejects(deletePost(models, { postId: post._id }), {
      status: 404,
    });
  });
});
