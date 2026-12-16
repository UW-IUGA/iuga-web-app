/*
Purpose: Seed a LOCAL development database with 90 days of fictional shop orders and logged social posts,
         so the officer Insights page (/admin/shop/insights) has plenty to show, including its edge cases.
Usage:   DB_URI=<local uri> node backend/scripts/seed-shop-insights.mjs [--if-empty]
         --if-empty skips the run when seeded insights orders already exist, preserving edits.
         Without it, the script always resets the seeded insights rows. Dates are relative to the run,
         so run it again (without --if-empty) to move the data up to today.
         npm start runs it with --if-empty on every local start.
Marks:   Seed users have uNetId "seed-*" and an @example.com email. Seeded orders have catalogId
         "seed-insights" and catalogVersion "seed"; seeded posts have a refCode starting with "seed-".
Stock:   Writes no stock counters: the "seed-insights" drop is never a checkout drop.
Safety:  Refuses any DB_URI whose host is not loopback.

Edge cases the data covers:
- A reel with a large spike that evening, many orders through its tracked link
- A story two days ago whose 3-day window is still open ("So far, …")
- Posts that bring no extra orders of their own, one of them followed by fewer orders (a finals-week dip)
- Two posts on the same day (stacked markers)
- A post in a dead week: no orders before or after
- A post near midnight whose orders spill into the next day
- A post with an 80-character title and no link
- A post older than 90 days whose link still brings orders, and a tracked-link code no post owns
- A spike evening with many overlapping dots, orders at 12:00 AM and 11:59 PM, a 5-item order
- Dropped orders (never counted), refunds, unanswered checkout questions, orders placed today
*/

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { shopPostsSchema, shopPurchasesSchema, usersSchema } from "../schemas/schemas.js";
import { dayKey, dayKeys, minuteOfDay } from "../routes/api/v1/utils/shopInsights.js";

const CATALOG_ID = "seed-insights";
const CATALOG_VERSION = "seed";
const HOUR_MS = 60 * 60 * 1000;
const RANGE_DAYS = 90;

const PRODUCTS = [
  { sku: "info-hoodie", name: "Hoodie", unitPriceCents: 3200, sizes: ["S", "M", "L", "XL"], weight: 5 },
  { sku: "info-crewneck", name: "Crewneck", unitPriceCents: 3000, sizes: ["S", "M", "L"], weight: 3 },
  { sku: "info-baseball-tee", name: "Baseball Tee", unitPriceCents: 2200, sizes: ["S", "M", "L"], weight: 2 },
  { sku: "info-tote-bag", name: "Tote Bag", unitPriceCents: 2000, sizes: ["One Size"], weight: 3 },
];

// Fictional buyers; phone numbers are not stored here, and emails use example.com.
const FIRST = ["Ava", "Ben", "Chloe", "Diego", "Esha", "Felix", "Grace", "Hiro", "Iris", "Jonah", "Kira", "Leo"];
const LAST = ["Park", "Silva", "Okafor", "Nguyen", "Patel", "Larsen", "Cohen", "Ito", "Moreno", "Ali"];
const BUYER_COUNT = 24;

/*
 * Posts by days ago and Pacific time. boost is the extra orders it brings over the next three days;
 * linkShare is the share of those that open the shop through its tracked link.
 */
const POSTS = [
  { code: "seed-hoodie-reel", kind: "reel", title: "Hoodie drop reel", daysAgo: 6, at: "19:00", boost: 38, linkShare: 0.45, url: "https://www.instagram.com/reel/seed-hoodie/" },
  { code: "seed-last-call", kind: "story", title: "Last call story", daysAgo: 2, at: "12:00", boost: 9, linkShare: 0.6, url: null },
  { code: "seed-crewneck-post", kind: "post", title: "Crewneck colors post", daysAgo: 20, at: "09:00", boost: 0, linkShare: 0, url: "https://www.instagram.com/p/seed-crewneck/" },
  { code: "seed-finals-post", kind: "post", title: "Study break merch post", daysAgo: 36, at: "15:30", boost: 0, linkShare: 0, url: null },
  { code: "seed-tote-story", kind: "story", title: "Tote bag story", daysAgo: 45, at: "11:00", boost: 6, linkShare: 0.5, url: null },
  { code: "seed-tote-reel", kind: "reel", title: "Tote bag reel", daysAgo: 45, at: "18:45", boost: 10, linkShare: 0.4, url: "https://www.instagram.com/reel/seed-tote/" },
  { code: "seed-quiet-post", kind: "post", title: "Break week reminder", daysAgo: 60, at: "10:00", boost: 0, linkShare: 0, url: null },
  { code: "seed-midnight-story", kind: "story", title: "Midnight restock story", daysAgo: 10, at: "23:50", boost: 8, linkShare: 0.5, url: null },
  { code: "seed-long-title", kind: "other", title: "Club fair table flyer with a QR code to the shop for new and returning members!!", daysAgo: 80, at: "13:00", boost: 5, linkShare: 0.8, url: null },
  { code: "seed-old-reel", kind: "reel", title: "Last quarter's reel", daysAgo: 110, at: "17:00", boost: 0, linkShare: 0, url: null },
];

// A tracked-link code that no logged post owns, as if someone shared a link from a deleted post.
const ORPHAN_CODE = "seed-deleted-post";
const HEARD = ["instagram", "instagram", "instagram", "discord", "discord", "friend", "friend", "class", "email", "other"];

// mulberry32: a small seeded generator, so every run writes the same data.
function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = generator(20261203);
const pick = (list) => list[Math.floor(random() * list.length)];
function poisson(mean) {
  const limit = Math.exp(-mean);
  let count = 0;
  let product = random();
  while (product > limit) {
    count += 1;
    product *= random();
  }
  return count;
}

// The instant a Pacific day key and minute of the day name, through daylight saving changes.
function pacificMs(key, minute) {
  const [year, month, day] = key.split("-").map(Number);
  for (const offsetHours of [8, 7]) {
    const ms = Date.UTC(year, month - 1, day, 0, minute) + offsetHours * HOUR_MS;
    if (dayKey(ms) === key && minuteOfDay(ms) === minute) return ms;
  }
  return Date.UTC(year, month - 1, day, 0, minute) + 8 * HOUR_MS;
}

function keyDaysAgo(nowMs, daysAgo) {
  return dayKeys(nowMs, daysAgo + 1)[0];
}

function parseTime(text) {
  const [hours, minutes] = text.split(":").map(Number);
  return hours * 60 + minutes;
}

// Ordinary shoppers mostly buy from late morning to late evening.
function shopperMinute() {
  const hour = pick([9, 10, 11, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20, 21, 21, 22, 23, 1]);
  return hour * 60 + Math.floor(random() * 60);
}

function randomLines() {
  const lineCount = random() < 0.75 ? 1 : 2;
  const lines = [];
  for (let index = 0; index < lineCount; index += 1) {
    const total = PRODUCTS.reduce((sum, product) => sum + product.weight, 0);
    let roll = random() * total;
    const product = PRODUCTS.find((candidate) => (roll -= candidate.weight) < 0) ?? PRODUCTS[0];
    const size = pick(product.sizes);
    if (lines.some((line) => line.sku === product.sku && line.size === size)) continue;
    lines.push({ sku: product.sku, name: product.name, size, quantity: random() < 0.85 ? 1 : 2, unitPriceCents: product.unitPriceCents });
  }
  return lines;
}

function bulkLines() {
  return PRODUCTS.flatMap((product, index) =>
    index === 0
      ? [
        { sku: product.sku, name: product.name, size: "M", quantity: 2, unitPriceCents: product.unitPriceCents },
        { sku: product.sku, name: product.name, size: "L", quantity: 1, unitPriceCents: product.unitPriceCents },
      ]
      : [{ sku: product.sku, name: product.name, size: product.sizes[0], quantity: 1, unitPriceCents: product.unitPriceCents }],
  );
}

// Orders a day would see with no post: fewer on weekends, none in break week, a dip during finals.
function baselineMean(daysAgo, key) {
  if (daysAgo >= 57 && daysAgo <= 63) return 0;
  if (daysAgo >= 33 && daysAgo <= 39) return 0.4;
  const weekday = new Date(`${key}T12:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6 ? 0.8 : 1.8;
}

function buildPlan(nowMs) {
  const orders = [];
  const add = (ms, extra = {}) => {
    if (ms > nowMs) return;
    orders.push({ ms, lines: randomLines(), referral: null, heardFrom: random() < 0.35 ? null : pick(HEARD), ...extra });
  };

  for (let daysAgo = RANGE_DAYS + 5; daysAgo >= 0; daysAgo -= 1) {
    const key = keyDaysAgo(nowMs, daysAgo);
    const count = poisson(baselineMean(daysAgo, key));
    for (let index = 0; index < count; index += 1) add(pacificMs(key, shopperMinute()));
  }

  for (const post of POSTS) {
    const postedMs = pacificMs(keyDaysAgo(nowMs, post.daysAgo), parseTime(post.at));
    for (let index = 0; index < post.boost; index += 1) {
      // Most orders come in the first evening; the rest trail off over three days.
      const hoursAfter = Math.min(71.5, -Math.log(1 - random()) * 9);
      const viaLink = random() < post.linkShare;
      add(postedMs + hoursAfter * HOUR_MS + Math.floor(random() * 60_000), {
        referral: viaLink ? post.code : null,
        heardFrom: viaLink ? "instagram" : random() < 0.5 ? "instagram" : random() < 0.4 ? null : pick(HEARD),
      });
    }
  }

  // The old reel's link and the orphan code keep bringing a few orders.
  [3, 17, 41, 66].forEach((daysAgo) => add(pacificMs(keyDaysAgo(nowMs, daysAgo), 20 * 60 + daysAgo), { referral: "seed-old-reel" }));
  [8, 25].forEach((daysAgo) => add(pacificMs(keyDaysAgo(nowMs, daysAgo), 14 * 60), { referral: ORPHAN_CODE }));

  // Midnight edges and one order with five lines.
  add(pacificMs(keyDaysAgo(nowMs, 15), 0), { heardFrom: "friend" });
  add(pacificMs(keyDaysAgo(nowMs, 15), 23 * 60 + 59), { heardFrom: null });
  add(pacificMs(keyDaysAgo(nowMs, 27), 13 * 60 + 10), { lines: bulkLines(), heardFrom: "class" });

  orders.sort((a, b) => a.ms - b.ms);
  return orders.map((order, index) => {
    const ageDays = (nowMs - order.ms) / (24 * HOUR_MS);
    let status = "paid";
    if (index % 17 === 5) status = "not_paid";
    else if (index % 29 === 11) status = "refunded";
    else if (ageDays < 3 && index % 3 === 0) status = "pending";
    return { ...order, status, pickedUp: status === "paid" && ageDays > 4 };
  });
}

function requireLoopbackUri() {
  const uri = process.env.DB_URI;
  if (!uri) throw new Error("DB_URI is not set. Pass the local MongoDB uri, e.g. DB_URI=mongodb://127.0.0.1:27017/iuga");
  const hosts = uri.replace(/^mongodb(\+srv)?:\/\//, "").split("/")[0].split("@").pop().split(",");
  const isLoopback = hosts.every((host) => /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host));
  if (!isLoopback || uri.startsWith("mongodb+srv://")) {
    throw new Error("Refusing to seed a database that is not on this machine.");
  }
  return uri;
}

async function main() {
  const uri = requireLoopbackUri();
  const ifEmpty = process.argv.includes("--if-empty");
  await mongoose.connect(uri);
  const Users = mongoose.model("Users", usersSchema);
  const ShopPurchases = mongoose.model("ShopPurchases", shopPurchasesSchema);
  const ShopPosts = mongoose.model("ShopPosts", shopPostsSchema);

  try {
    await Promise.all([Users.init(), ShopPurchases.init(), ShopPosts.init()]);
    if (ifEmpty && (await ShopPurchases.exists({ catalogId: CATALOG_ID }))) {
      console.log(`[seed] seeded insights orders already exist in ${mongoose.connection.name}; skipping. Run npm run seed:insights to reset them and move them up to today.`);
      return;
    }
    await ShopPurchases.deleteMany({ catalogId: CATALOG_ID });
    await ShopPosts.deleteMany({ refCode: /^seed-/ });

    const buyers = [];
    for (let index = 0; index < BUYER_COUNT; index += 1) {
      const first = FIRST[index % FIRST.length];
      const last = LAST[(index * 7) % LAST.length];
      const netId = `seed-buyer-${String(index + 1).padStart(2, "0")}`;
      const user = await Users.findOneAndUpdate(
        { uNetId: netId },
        { $setOnInsert: { uFirstName: first, uLastName: last, uDisplayName: `${first} ${last}`, uEmail: `${netId}@example.com`, uNetId: netId } },
        { upsert: true, returnDocument: "after" },
      ).lean();
      buyers.push(user);
    }

    const nowMs = Date.now();
    await ShopPosts.insertMany(
      POSTS.map((post) => {
        const postedAt = new Date(pacificMs(keyDaysAgo(nowMs, post.daysAgo), parseTime(post.at)));
        return {
          postedAt,
          kind: post.kind,
          publishedAt: postedAt,
          format: post.kind,
          title: post.title,
          url: post.url,
          refCode: post.code,
          createdBy: buyers[0]._id,
        };
      }),
    );

    const plan = buildPlan(nowMs);
    await ShopPurchases.insertMany(
      plan.map((order, index) => {
        const buyer = buyers[index % buyers.length];
        const totalCents = order.lines.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0);
        return {
          holdId: new mongoose.Types.ObjectId(),
          userId: buyer._id,
          catalogId: CATALOG_ID,
          catalogVersion: CATALOG_VERSION,
          venmoUsername: `${buyer.uNetId}-venmo`,
          lines: order.lines,
          totalCents,
          status: order.status,
          amountReceivedCents: order.status === "paid" ? totalCents : null,
          confirmedAt: new Date(order.ms),
          pickedUpAt: order.pickedUp ? new Date(order.ms + 3 * 24 * HOUR_MS) : null,
          pickedUpBy: order.pickedUp ? buyers[0]._id : null,
          referral: order.referral,
          heardFrom: order.heardFrom,
        };
      }),
    );
    const counted = plan.filter((order) => order.status !== "not_paid").length;
    console.log(`[seed] ${POSTS.length} posts and ${plan.length} orders (${counted} counted, ${plan.length - counted} dropped) written to ${mongoose.connection.name}.`);
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(`[seed] ${error.message}`);
    process.exitCode = 1;
  });
}
