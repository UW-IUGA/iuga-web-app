/*
Purpose: Move the shop settings into one storesettings document. Reads shopsettings (key "shop"),
         shoplimitdefaults (key "default") and shopproductlimits, and writes their values into
         storesettings as { key, checkout, pickup, limits }.
Usage:   DB_URI=<uri> node backend/scripts/migrations/store-settings.mjs --db <name> [--apply]
         Without --apply it is a dry run: it reports what it would do and writes nothing.
Safety:  Never deletes, drops or edits the old collections. Writes only when storesettings has no
         "shop" document. A second run changes nothing. If storesettings already holds different
         values, it stops and reports a conflict instead of overwriting them. Prints counts, not values.
*/

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const SETTINGS_KEY = "shop";
const DEFAULT_LIMIT_KEY = "default";

function isValidLimit(value) {
  return Number.isInteger(value) && value >= 1;
}

function isValidSku(sku) {
  return typeof sku === "string" && sku.length > 0 && !sku.includes(".") && !sku.startsWith("$");
}

function sortedObject(entries) {
  return Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b)));
}

/*
 * @behavior The storesettings document the old collections describe, or the problems that stop the move.
 * @returns {{ doc: object | null, problems: string[] }} doc is null when there is nothing to move
 */
export function buildStoreSettings({ settings, defaultLimit, productLimits }, now = new Date()) {
  const problems = [];
  if (defaultLimit && !isValidLimit(defaultLimit.perStudentLimit)) {
    problems.push("the default per-student limit is not a whole number of 1 or more");
  }
  const badSkus = productLimits.filter((product) => !isValidSku(product.sku)).length;
  if (badSkus > 0) problems.push(`${badSkus} product limit(s) have a SKU that cannot be a key ("." or a leading "$")`);
  const badLimits = productLimits.filter((product) => !isValidLimit(product.perStudentLimit)).length;
  if (badLimits > 0) problems.push(`${badLimits} product limit(s) are not a whole number of 1 or more`);
  if (problems.length > 0) return { doc: null, problems };

  if (!settings && !defaultLimit && productLimits.length === 0) return { doc: null, problems };

  const timestamps = [settings, defaultLimit, ...productLimits].filter(Boolean);
  const updatedAt = timestamps.reduce(
    (latest, source) => (source.updatedAt && source.updatedAt > latest ? source.updatedAt : latest),
    settings?.updatedAt ?? settings?.createdAt ?? now,
  );
  return {
    doc: {
      ...(settings?._id ? { _id: settings._id } : {}),
      key: SETTINGS_KEY,
      checkout: {
        paused: settings?.newCheckoutsPaused === true,
        pausesAt: settings?.maintenanceAt ?? null,
      },
      pickup: {
        location: settings?.pickupLocation ?? "",
        room: settings?.pickupRoom ?? "",
        slots: (settings?.pickupSlots ?? []).map(({ date, startMinute, endMinute }) => ({ date, startMinute, endMinute })),
      },
      limits: {
        defaultPerStudent: defaultLimit?.perStudentLimit ?? null,
        bySku: sortedObject(productLimits.map((product) => [product.sku, product.perStudentLimit])),
      },
      createdAt: settings?.createdAt ?? now,
      updatedAt,
    },
    problems,
  };
}

function comparable(doc) {
  const pausesAt = doc.checkout?.pausesAt;
  return JSON.stringify({
    checkout: {
      paused: doc.checkout?.paused === true,
      pausesAt: pausesAt ? new Date(pausesAt).toISOString() : null,
    },
    pickup: {
      location: doc.pickup?.location ?? "",
      room: doc.pickup?.room ?? "",
      slots: (doc.pickup?.slots ?? []).map(({ date, startMinute, endMinute }) => ({ date, startMinute, endMinute })),
    },
    limits: {
      defaultPerStudent: doc.limits?.defaultPerStudent ?? null,
      bySku: sortedObject(Object.entries(doc.limits?.bySku ?? {})),
    },
  });
}

/*
 * @behavior Moves the old shop settings into storesettings. Never changes the old collections.
 * @param db — a MongoDB database handle (mongoose connection.db)
 * @param options.apply — false for a dry run
 * @returns {Promise<{ outcome: "nothing-to-move" | "would-insert" | "inserted" | "already-migrated"
 *          | "conflict" | "invalid", counts: object, problems: string[] }>}
 */
export async function migrateStoreSettings(db, { apply = false } = {}) {
  const [settingsDocs, defaultLimit, productLimits, existing] = await Promise.all([
    db.collection("shopsettings").find({}).toArray(),
    db.collection("shoplimitdefaults").findOne({ key: DEFAULT_LIMIT_KEY }),
    db.collection("shopproductlimits").find({}).toArray(),
    db.collection("storesettings").findOne({ key: SETTINGS_KEY }),
  ]);
  const settings = settingsDocs.find((doc) => doc.key === SETTINGS_KEY) ?? null;
  const counts = {
    shopsettings: settingsDocs.length,
    shoplimitdefaults: defaultLimit ? 1 : 0,
    shopproductlimits: productLimits.length,
    storesettings: existing ? 1 : 0,
  };
  const problems = [];
  const ignored = settingsDocs.length - (settings ? 1 : 0);
  if (ignored > 0) problems.push(`${ignored} shopsettings document(s) without key "shop" are not moved`);

  const built = buildStoreSettings({ settings, defaultLimit, productLimits });
  problems.push(...built.problems);
  if (built.problems.length > 0) return { outcome: "invalid", counts, problems };
  if (!built.doc) return { outcome: existing ? "already-migrated" : "nothing-to-move", counts, problems };

  if (existing) {
    const outcome = comparable(existing) === comparable(built.doc) ? "already-migrated" : "conflict";
    if (outcome === "conflict") problems.push("storesettings already holds different values; nothing was written");
    return { outcome, counts, problems };
  }
  if (!apply) return { outcome: "would-insert", counts, problems };

  await db.collection("storesettings").insertOne(built.doc);
  return { outcome: "inserted", counts: { ...counts, storesettings: 1 }, problems };
}

function readArgs(argv) {
  const dbIndex = argv.indexOf("--db");
  const dbName = dbIndex >= 0 ? argv[dbIndex + 1] : undefined;
  return { dbName, apply: argv.includes("--apply") };
}

async function main() {
  const { dbName, apply } = readArgs(process.argv.slice(2));
  if (!process.env.DB_URI) throw new Error("Set DB_URI to the cluster's connection string.");
  if (!dbName || dbName.startsWith("--")) throw new Error("Name the database with --db <name>, for example --db staging.");

  await mongoose.connect(process.env.DB_URI, { dbName });
  try {
    const result = await migrateStoreSettings(mongoose.connection.db, { apply });
    console.log(`[migrate] database: ${dbName}${apply ? "" : " (dry run, nothing written)"}`);
    for (const [name, count] of Object.entries(result.counts)) console.log(`[migrate] ${name}: ${count}`);
    for (const problem of result.problems) console.log(`[migrate] problem: ${problem}`);
    console.log(`[migrate] outcome: ${result.outcome}`);
    if (result.outcome === "conflict" || result.outcome === "invalid") process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(`[migrate] ${error.message}`);
    process.exit(1);
  });
}
