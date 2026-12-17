/*
Purpose: Copy promotional posts' kind and postedAt into their new names, format and publishedAt, on a
         LOCAL database, to rehearse the rename before it is ever run on real data.
Usage:   DB_URI=<local uri> node backend/scripts/backfill-post-fields.mjs [--apply] [--ids <id>,<id>]
         Without --apply it only counts. --ids limits the run to the listed posts.
Counts:  eligible (missing a new field), complete (both new fields already match), conflicting (a new
         field is null, the wrong type, or disagrees; left alone), skipped (kind not an allowed value, or
         postedAt not a Date), copied.
         It prints counts only, no post contents.
Safety:  Refuses any DB_URI whose host is not loopback, connects only to that host, and refuses a
         replica set with a member on another machine. Sets only fields that are missing, and only while
         kind and postedAt still hold the values it read, so a second run copies nothing.
*/

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { shopPostsSchema } from "../schemas/schemas.js";
import { POST_FORMATS } from "../routes/api/v1/utils/shopInsights.js";

const has = (post, field) => Object.hasOwn(post, field);

// A new field that is present but null, undefined or of the wrong type counts as a disagreement, so it is
// never overwritten. A post whose kind or postedAt is not a value the schema allows has nothing to copy.
function classify(post) {
  if (!POST_FORMATS.includes(post.kind) || !(post.postedAt instanceof Date))
    return "skipped";
  const formatDisagrees = has(post, "format") && post.format !== post.kind;
  const dateDisagrees =
    has(post, "publishedAt") &&
    !(
      post.publishedAt instanceof Date &&
      post.publishedAt.getTime() === post.postedAt.getTime()
    );
  if (formatDisagrees || dateDisagrees) return "conflicting";
  return has(post, "format") && has(post, "publishedAt")
    ? "complete"
    : "eligible";
}

/*
 * @behavior Sets format and publishedAt where missing, only while the post still has the kind and postedAt
 *           it was read with and the field is still missing. Returns whether the post was changed.
 */
export async function copyMissingFields(Posts, post) {
  const filter = { _id: post._id, kind: post.kind, postedAt: post.postedAt };
  const set = {};
  if (!has(post, "format")) {
    filter.format = { $exists: false };
    set.format = post.kind;
  }
  if (!has(post, "publishedAt")) {
    filter.publishedAt = { $exists: false };
    set.publishedAt = post.postedAt;
  }
  const result = await Posts.collection.updateOne(filter, { $set: set });
  return result.modifiedCount === 1;
}

/*
 * @behavior Counts every post (or only `ids`) by what a copy would do, and with `apply` copies the
 *           eligible ones. Conflicting posts are never written.
 */
export async function backfillPostFields(Posts, { apply = false, ids } = {}) {
  const counts = {
    eligible: 0,
    complete: 0,
    conflicting: 0,
    skipped: 0,
    copied: 0,
  };
  const filter = ids
    ? { _id: { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) } }
    : {};
  const cursor = Posts.collection.find(filter, {
    projection: { kind: 1, postedAt: 1, format: 1, publishedAt: 1 },
  });
  for await (const post of cursor) {
    const outcome = classify(post);
    counts[outcome] += 1;
    if (
      apply &&
      outcome === "eligible" &&
      (await copyMissingFields(Posts, post))
    )
      counts.copied += 1;
  }
  return counts;
}

function requireLoopbackUri() {
  const uri = process.env.DB_URI;
  if (!uri)
    throw new Error(
      "DB_URI is not set. Pass the local MongoDB uri, e.g. DB_URI=mongodb://127.0.0.1:27017/iuga",
    );
  const hosts = uri
    .replace(/^mongodb(\+srv)?:\/\//, "")
    .split("/")[0]
    .split("@")
    .pop()
    .split(",");
  if (!hosts.every(isLoopbackHost) || uri.startsWith("mongodb+srv://")) {
    throw new Error(NOT_LOCAL);
  }
  return uri;
}

const NOT_LOCAL = "Refusing to change a database that is not on this machine.";
const isLoopbackHost = (host) =>
  /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host);

/*
 * @behavior Throws unless the connected server and every replica set member it names is on this machine.
 *           A loopback port can forward to another machine, and a replica set names its own members, so
 *           this catches a forwarded replica set. A forwarded server that is not a replica set looks local.
 */
export async function requireLoopbackServer(connection) {
  const hello = await connection.db.admin().command({ hello: 1 });
  const members = [hello.me, ...(hello.hosts ?? [])].filter(Boolean);
  if (!members.every(isLoopbackHost)) throw new Error(NOT_LOCAL);
}

function readArgs(argv) {
  // An unknown or misspelled option (say --ids=<id>) must not quietly widen the run to every post.
  argv.forEach((arg, index) => {
    if (arg !== "--apply" && arg !== "--ids" && argv[index - 1] !== "--ids") {
      throw new Error(`Unknown argument: ${arg}`);
    }
  });
  if (argv.filter((arg) => arg === "--ids").length > 1) {
    throw new Error("Give --ids once, with every post id in one list.");
  }
  const apply = argv.includes("--apply");
  const idsAt = argv.indexOf("--ids");
  const ids =
    idsAt === -1
      ? undefined
      : (argv[idsAt + 1] ?? "").split(",").filter(Boolean);
  if (
    ids &&
    (ids.length === 0 || !ids.every((id) => mongoose.isValidObjectId(id)))
  ) {
    throw new Error("--ids takes a comma-separated list of post ids.");
  }
  return { apply, ids };
}

async function main() {
  const uri = requireLoopbackUri();
  const options = readArgs(process.argv.slice(2));
  // Only the server named in DB_URI, never the members it reports, and no index or collection builds,
  // so a dry run writes nothing.
  await mongoose.connect(uri, {
    directConnection: true,
    autoIndex: false,
    autoCreate: false,
  });
  try {
    await requireLoopbackServer(mongoose.connection);
    const counts = await backfillPostFields(
      mongoose.model("ShopPosts", shopPostsSchema),
      options,
    );
    console.log(
      `[backfill] ${options.apply ? "applied" : "dry run"}: ${JSON.stringify(counts)}`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  main().catch((error) => {
    console.error(`[backfill] ${error.message}`);
    process.exitCode = 1;
  });
}
