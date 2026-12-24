/*
Purpose: Let officers see how a drop sold and whether a social post moved its sales: orders per day with the posts
         they logged, what sold, and for each post the orders before and after it and through its tracked link.

Authentication/Authorization Requirements:
- Every route: the shop.purchases.review permission, checked on every request

Expected Request Information:
- GET /insights: query { drop? } (a drop's id; without it, the drop on sale, or else the latest to open)
- GET /insights?days=: 14, 30, or 90, for orders from every drop in that many days
- POST /insights/posts: body { publishedAt, format, title, url? }
  (publishedAt is an ISO date no more than a day ahead; format is reel, post, story, or other; title is up to 80
  characters; url is an optional http(s) link to the post, up to 300 characters)
- DELETE /insights/posts/:postId

Expected Response Information:
- GET /insights: 200 { status: "success", drops: [{ id, name }], summary: { drop: { id, name, opensAt, closesAt },
  windowDays, daily: [{ date, orders }], totals: { orders, units, salesCents },
  products: [{ sku, name, units, sizes: [{ size, units }] }], heardFrom, posts } } (paid and pending orders only;
  heardFrom and posts are as below; summary is null when nothing has ever been on sale)
- GET /insights?days=: 200 { status: "success", insights: { days, windowDays, daily: [{ date, orders, units }],
  totals: { orders, units }, times: [{ day, minute, units, items: [{ name, size, quantity }], referral, heardFrom }], heardFrom: { instagram, discord, friend, class, email, other, unanswered },
  referrals: [{ code, orders }], posts: [{ id, publishedAt, day, minute, format, title, url, refCode, before, after,
  windowOpen, viaLink }] } } (dropped orders are not counted; minute is minutes since Pacific midnight)
- POST /insights/posts: 201 { status: "success", post: { id, publishedAt, format, title, url, refCode } }
- DELETE /insights/posts/:postId: 200 { status: "success" }
  - 400 Invalid input
  - 401 Not authenticated
  - 403 Not authorized
  - 404 Post or drop not found
  - 409 No unique tracked-link code could be made
  - 500 Database failure
Every response is private and not cached.
*/

import express from "express";
import { sendError } from "../helpers/sendError.js";
import { sendSuccess } from "../helpers/sendSuccess.js";
import { requirePermission } from "../utils/auth.js";
import * as defaultInsightsStore from "../utils/shopInsights.js";
import {
  DAY_MS,
  MAX_POST_TITLE,
  MAX_POST_URL,
  POST_FORMATS,
  RANGE_DAYS,
} from "../utils/shopInsights.js";
import { HttpError } from "../../../../errorUtil.js";

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

function publicPost(post) {
  return {
    id: String(post._id),
    publishedAt: new Date(post.publishedAt).toISOString(),
    format: post.format,
    title: post.title,
    url: post.url ?? null,
    refCode: post.refCode,
  };
}

function readPost(body, nowMs) {
  const postedMs = typeof body?.publishedAt === "string" ? Date.parse(body.publishedAt) : NaN;
  if (Number.isNaN(postedMs)) return { error: "Enter when the post went up." };
  if (postedMs > nowMs + DAY_MS) return { error: "A post can't be more than a day in the future." };
  if (!POST_FORMATS.includes(body.format)) return { error: "Choose reel, post, story, or other." };
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || title.length > MAX_POST_TITLE) {
    return { error: `Give the post a name of 1 to ${MAX_POST_TITLE} characters.` };
  }
  let url = null;
  if (body.url != null && body.url !== "") {
    let parsed = null;
    try {
      parsed = typeof body.url === "string" && body.url.length <= MAX_POST_URL ? new URL(body.url) : null;
    } catch {
      parsed = null;
    }
    if (!parsed || !["http:", "https:"].includes(parsed.protocol)) {
      return { error: "Enter the post's link starting with https://, or leave it blank." };
    }
    url = parsed.toString();
  }
  return { fields: { publishedAt: new Date(postedMs), format: body.format, title, url } };
}

function sendInsightsFailure(res, error) {
  if (error instanceof HttpError) return sendError(res, error.status, error.message);
  console.error(error);
  return sendError(res, 500);
}

/**
 * @behavior Router for the shop insights routes, mounted under /shop.
 * @param options.catalog — the shop's current catalog, which names the drop on sale
 * @param options.insightsStore — insights functions; defaults to the MongoDB-backed store
 * @param options.now — clock function returning the current time in milliseconds
 */
export function createShopInsightsRouter({ catalog, insightsStore = defaultInsightsStore, now = Date.now }) {
  const router = express.Router();
  const requireReviewer = requirePermission("shop.purchases.review");

  router.use("/insights", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });

  async function sendDropInsights(req, res) {
    const dropId = req.query.drop;
    if (dropId !== undefined && (typeof dropId !== "string" || dropId === "")) {
      return sendError(res, 400, "Choose one drop.");
    }
    try {
      return sendSuccess(res, await insightsStore.getDropInsights(req.models, { dropId, activeCatalog: catalog, nowMs: now() }));
    } catch (failure) {
      return sendInsightsFailure(res, failure);
    }
  }

  router.get("/insights", requireReviewer, async (req, res) => {
    if (req.query.days === undefined) return sendDropInsights(req, res);
    const days = Number(req.query.days);
    if (!RANGE_DAYS.includes(days)) {
      return sendError(res, 400, `days must be one of ${RANGE_DAYS.join(", ")}.`);
    }
    try {
      const insights = await insightsStore.getInsights(req.models, { days, nowMs: now() });
      return sendSuccess(res, { insights });
    } catch (failure) {
      return sendInsightsFailure(res, failure);
    }
  });

  router.post("/insights/posts", requireReviewer, async (req, res) => {
    const { fields, error } = readPost(req.body, now());
    if (error) return sendError(res, 400, error);
    try {
      const post = await insightsStore.createPost(req.models, { ...fields, createdBy: req.session.userId });
      return res.status(201).json({ status: "success", post: publicPost(post) });
    } catch (failure) {
      return sendInsightsFailure(res, failure);
    }
  });

  router.delete("/insights/posts/:postId", requireReviewer, async (req, res) => {
    if (!OBJECT_ID_PATTERN.test(req.params.postId)) return sendError(res, 404, "Post not found.");
    try {
      await insightsStore.deletePost(req.models, { postId: req.params.postId });
      return sendSuccess(res, {});
    } catch (failure) {
      return sendInsightsFailure(res, failure);
    }
  });

  return router;
}
