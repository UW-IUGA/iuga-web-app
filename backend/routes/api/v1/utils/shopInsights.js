/*
 * Purpose: Shop insights for officers: how one drop sold, the social posts officers log, and how each post lines
 *          up with that drop's orders (the days before and after it, orders that arrived through its tracked
 *          link, and what buyers answered when asked how they heard about the sale).
 * Authentication/Authorization Requirements: None here; the insights routes check shop.purchases.review.
 * Expected Request Information: The models, a drop, and the clock.
 * Expected Response Information: Plain summaries the insights routes send as they are.
 */

import { randomBytes } from "node:crypto";
import { dropForPost, listDrops } from "./shopDrops.js";
import { HEARD_FROM } from "./shopOrderSource.js";
import { DUPLICATE_KEY } from "../../../../errorUtil.js";

export const TIME_ZONE = "America/Los_Angeles";
export const DAY_MS = 24 * 60 * 60 * 1000;
// How many days before and after a post are compared.
export const POST_WINDOW_DAYS = 3;
export const POST_FORMATS = ["reel", "post", "story", "other"];
export const MAX_POST_TITLE = 80;
export const MAX_POST_URL = 300;
// Dropped and refunded orders are not sales, so a drop's orders, items, and dollars leave them out.
const SOLD_STATUSES = ["pending", "paid"];
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "2XL"];

export class ShopInsightsError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// "2030-03-01": the Pacific calendar day an instant falls on.
export function dayKey(ms) {
  return dayKeyFormat.format(new Date(ms));
}

const minuteFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// Minutes since Pacific midnight for an instant: 0 to 1439.
export function minuteOfDay(ms) {
  const parts = Object.fromEntries(minuteFormat.formatToParts(new Date(ms)).map(({ type, value }) => [type, value]));
  return Number(parts.hour) * 60 + Number(parts.minute);
}

// The last `days` Pacific calendar days, oldest first, ending with today.
export function dayKeys(nowMs, days) {
  const [year, month, day] = dayKey(nowMs).split("-").map(Number);
  const keys = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    keys.push(new Date(Date.UTC(year, month - 1, day - offset)).toISOString().slice(0, 10));
  }
  return keys;
}

function toSummaryOrder({ payment, attribution, ...order }) {
  return { ...order, status: payment.status, referral: attribution?.refCode, heardFrom: attribution?.heardFrom };
}

function units(order) {
  return order.lines.reduce((sum, line) => sum + line.qty, 0);
}

// Each post beside the orders in the POST_WINDOW_DAYS before and after it. windowOpen: that time is not over yet.
function comparePosts({ posts, orders, linkOrders, nowMs }) {
  const windowMs = POST_WINDOW_DAYS * DAY_MS;
  const orderTimes = orders.map((order) => new Date(order.confirmedAt).getTime());
  const countBetween = (fromMs, toMs) => orderTimes.filter((ms) => ms >= fromMs && ms < toMs).length;
  return posts.map((post) => {
    const postedMs = new Date(post.publishedAt).getTime();
    return {
      id: String(post._id),
      publishedAt: new Date(postedMs).toISOString(),
      day: dayKey(postedMs),
      format: post.format,
      title: post.title,
      url: post.url ?? null,
      refCode: post.refCode,
      before: countBetween(postedMs - windowMs, postedMs),
      after: countBetween(postedMs, postedMs + windowMs),
      windowOpen: postedMs + windowMs > nowMs,
      viaLink: linkOrders[post.refCode] ?? 0,
    };
  });
}

function countBy(items, keyOf) {
  const counts = {};
  for (const item of items) counts[keyOf(item)] = (counts[keyOf(item)] ?? 0) + 1;
  return counts;
}

// Every calendar day from one day key to another, both included.
function daysThrough(firstDay, lastDay) {
  const days = [];
  for (let ms = Date.parse(firstDay); ms <= Date.parse(lastDay); ms += DAY_MS) {
    days.push(new Date(ms).toISOString().slice(0, 10));
  }
  return days;
}

function sizeRank(size) {
  const rank = SIZE_ORDER.indexOf(size);
  return rank === -1 ? SIZE_ORDER.length : rank;
}

// What sold: most units first, and each product's sizes from smallest to largest.
function rankProducts(orders) {
  const products = new Map();
  for (const { sku, name, size, qty } of orders.flatMap((order) => order.lines)) {
    const product = products.get(sku) ?? { sku, name, units: 0, sizes: new Map() };
    product.units += qty;
    product.sizes.set(size, (product.sizes.get(size) ?? 0) + qty);
    products.set(sku, product);
  }
  return [...products.values()]
    .map((product) => ({
      ...product,
      sizes: [...product.sizes]
        .map(([size, soldUnits]) => ({ size, units: soldUnits }))
        .sort((a, b) => sizeRank(a.size) - sizeRank(b.size) || a.size.localeCompare(b.size)),
    }))
    .sort((a, b) => b.units - a.units || a.name.localeCompare(b.name));
}

/*
 * @behavior Summarizes how one drop sold. Days run from opening to closing, or to today while it is open, and
 *           stretch to include any order placed outside those dates, so the days always add up to the total.
 * @param drop — one entry from listDrops
 * @param orders — every order from that drop, whatever its payment status
 * @param posts — the posts that count for that drop, oldest first
 */
export function summarizeDrop({ drop, orders, posts, nowMs }) {
  const sold = orders.filter((order) => SOLD_STATUSES.includes(order.status));
  const ordersByDay = countBy(sold, (order) => dayKey(new Date(order.confirmedAt).getTime()));
  const lastOpenMs = Math.min(Date.parse(drop.closesAt), nowMs);
  const saleDays = [dayKey(Date.parse(drop.opensAt)), dayKey(lastOpenMs), ...Object.keys(ordersByDay)].sort();
  const answers = countBy(sold, (order) => order.heardFrom ?? "unanswered");

  return {
    drop: { id: drop.id, name: drop.name, opensAt: drop.opensAt, closesAt: drop.closesAt },
    windowDays: POST_WINDOW_DAYS,
    daily: daysThrough(saleDays.at(0), saleDays.at(-1)).map((date) => ({ date, orders: ordersByDay[date] ?? 0 })),
    totals: {
      orders: sold.length,
      units: sold.reduce((sum, order) => sum + units(order), 0),
      salesCents: sold.reduce((sum, order) => sum + order.totalCents, 0),
    },
    products: rankProducts(sold),
    heardFrom: Object.fromEntries([...HEARD_FROM, "unanswered"].map((answer) => [answer, answers[answer] ?? 0])),
    posts: comparePosts({
      posts,
      orders: sold,
      linkOrders: countBy(sold.filter((order) => order.referral), (order) => order.referral),
      nowMs,
    }),
  };
}

/*
 * @behavior Reads how one drop sold, with the list of drops an officer can switch to.
 * @param dropId — the drop to read; without it, the drop on sale, or else the latest to open
 * @returns { drops, summary }; summary is null when nothing has ever been on sale
 * @exceptions ShopInsightsError 404 when dropId names no drop
 */
export async function getDropInsights(models, { dropId, activeCatalog, nowMs }) {
  const orderDates = await models.Order.aggregate([
    { $match: { "payment.status": { $in: SOLD_STATUSES } } },
    { $group: { _id: "$catalog.id", firstOrderAt: { $min: "$confirmedAt" }, lastOrderAt: { $max: "$confirmedAt" } } },
    { $project: { _id: 0, id: "$_id", firstOrderAt: 1, lastOrderAt: 1 } },
  ]);
  const drops = listDrops({ activeCatalog, orderDates, nowMs });
  const drop = dropId === undefined ? drops[0] : drops.find(({ id }) => id === dropId);
  if (!drop && dropId !== undefined) throw new ShopInsightsError(404, "Drop not found.");
  if (!drop) return { drops: [], summary: null };

  const orders = await models.Order.find({ "catalog.id": drop.id })
    .select("confirmedAt payment.status totalCents lines attribution")
    .lean();
  const posts = await models.PromotionalPost.find({}).sort({ publishedAt: 1, _id: 1 }).lean();
  return {
    drops: drops.map(({ id, name }) => ({ id, name })),
    summary: summarizeDrop({
      drop,
      orders: orders.map(toSummaryOrder),
      posts: posts.filter((post) => dropForPost(drops, post.publishedAt).id === drop.id),
      nowMs,
    }),
  };
}

// "Hoodie drop!" -> "hoodie-drop", at most 24 characters, so codes stay short enough to read aloud.
function slug(title) {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24)
    .replace(/-+$/g, "") || "post";
}

function newRefCode(title) {
  return `${slug(title)}-${randomBytes(3).toString("hex").slice(0, 4)}`;
}

/*
 * @behavior Logs a post and gives it a unique tracked-link code made from its title, retrying on the rare
 *           duplicate code.
 */
export async function createPost(models, { publishedAt, format, title, url, createdBy }) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const post = await models.PromotionalPost.create({
        publishedAt,
        format,
        title,
        url,
        refCode: newRefCode(title),
        createdBy,
      });
      return post.toObject();
    } catch (error) {
      if (error?.code !== DUPLICATE_KEY) throw error;
    }
  }
  throw new ShopInsightsError(409, "Couldn't make a unique link for this post. Try again.");
}

// Removes a logged post. Orders that came through its link keep their code.
export async function deletePost(models, { postId }) {
  const result = await models.PromotionalPost.deleteOne({ _id: postId });
  if (result.deletedCount === 0) throw new ShopInsightsError(404, "Post not found.");
}
