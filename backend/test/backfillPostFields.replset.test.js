import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { shopPostsSchema } from "../schemas/schemas.js";
import {
  backfillPostFields,
  copyMissingFields,
  requireLoopbackServer,
} from "../scripts/backfill-post-fields.mjs";

// Runs only against a real MongoDB. Start one with
// scripts/start-replica-set-mongodb.sh and pass SHOP_REPLSET_URI.
const uri = process.env.SHOP_REPLSET_URI;
const run = uri ? describe : describe.skip;

const at = new Date("2030-03-08T19:00:00Z");
const later = new Date("2030-03-09T19:00:00Z");
const officerId = new mongoose.Types.ObjectId();
const id = () => new mongoose.Types.ObjectId();
const script = fileURLToPath(
  new URL("../scripts/backfill-post-fields.mjs", import.meta.url),
);
const runScript = (dbUri, args = []) =>
  spawnSync(process.execPath, [script, ...args], {
    encoding: "utf8",
    env: { ...process.env, DB_URI: dbUri },
    timeout: 15000,
  });

describe("the backfill command", () => {
  it("refuses a database that is not on this machine", () => {
    for (const dbUri of [
      "mongodb://db.example.com:27017/iuga",
      "mongodb://localhost.example.com:27017/iuga",
      "mongodb://notlocalhost:27017/iuga",
      "mongodb://127.0.0.1:27017,db.example.com:27017/iuga",
      "mongodb+srv://localhost/iuga",
    ]) {
      const result = runScript(dbUri);
      assert.equal(result.status, 1, dbUri);
      assert.match(result.stderr, /not on this machine/, dbUri);
    }
  });

  it("refuses a local port that leads to a replica set on another machine", async () => {
    const server = (hello) => ({
      db: { admin: () => ({ command: async () => hello }) },
    });
    await assert.rejects(
      requireLoopbackServer(
        server({ me: "10.0.0.5:27017", hosts: ["10.0.0.5:27017"] }),
      ),
      /not on this machine/,
    );
    await assert.rejects(
      requireLoopbackServer(
        server({
          me: "127.0.0.1:27017",
          hosts: ["127.0.0.1:27017", "db.example.com:27017"],
        }),
      ),
      /not on this machine/,
    );
    await requireLoopbackServer(
      server({ me: "127.0.0.1:27017", hosts: ["127.0.0.1:27017"] }),
    );
    await requireLoopbackServer(server({ isWritablePrimary: true }));
  });

  it("refuses an option it does not know, so a typo cannot widen the run", () => {
    const result = runScript("mongodb://127.0.0.1:1/iuga", [
      "--apply",
      "--ids=507f1f77bcf86cd799439011",
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unknown argument: --ids=/);
  });

  it("refuses --ids without a list of post ids", () => {
    const result = runScript("mongodb://127.0.0.1:1/iuga", [
      "--ids",
      "not-an-id",
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /comma-separated list of post ids/);
  });

  it("refuses --ids with nothing after it", () => {
    const result = runScript("mongodb://127.0.0.1:1/iuga", ["--ids"]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /comma-separated list of post ids/);
  });

  it("refuses --ids given twice, so no listed post is quietly dropped", () => {
    const result = runScript("mongodb://127.0.0.1:1/iuga", [
      "--ids",
      "507f1f77bcf86cd799439011",
      "--ids",
      "507f1f77bcf86cd799439012",
    ]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Give --ids once/);
  });
});

run("copying promotional post fields to their new names", () => {
  let connection;
  let Posts;
  let posts;

  before(async () => {
    connection = await mongoose
      .createConnection(uri, { dbName: `post_backfill_${Date.now()}` })
      .asPromise();
    Posts = connection.model("ShopPosts", shopPostsSchema);
    await Posts.init();
  });

  after(async () => {
    await connection.dropDatabase();
    await connection.close();
  });

  // Written straight to the collection, as records from before and during the rename would be.
  beforeEach(async () => {
    await Posts.deleteMany({});
    const base = (refCode) => ({
      title: refCode,
      url: null,
      refCode,
      createdBy: officerId,
    });
    posts = {
      oldOnly: { _id: id(), ...base("old-only"), kind: "reel", postedAt: at },
      oldWithFormat: {
        _id: id(),
        ...base("old-with-format"),
        kind: "post",
        postedAt: at,
        format: "post",
      },
      pair: {
        _id: id(),
        ...base("pair"),
        kind: "story",
        postedAt: at,
        format: "story",
        publishedAt: at,
      },
      formatConflict: {
        _id: id(),
        ...base("format-conflict"),
        kind: "reel",
        postedAt: at,
        format: "post",
      },
      dateConflict: {
        _id: id(),
        ...base("date-conflict"),
        kind: "reel",
        postedAt: at,
        publishedAt: later,
      },
      newOnly: {
        _id: id(),
        ...base("new-only"),
        format: "other",
        publishedAt: at,
      },
      noDate: { _id: id(), ...base("no-date"), kind: "post" },
      textDate: {
        _id: id(),
        ...base("text-date"),
        kind: "post",
        postedAt: "2030-03-08",
      },
      numberKind: { _id: id(), ...base("number-kind"), kind: 5, postedAt: at },
      nullFormat: {
        _id: id(),
        ...base("null-format"),
        kind: "post",
        postedAt: at,
        format: null,
      },
      nullDate: {
        _id: id(),
        ...base("null-date"),
        kind: "post",
        postedAt: at,
        publishedAt: null,
      },
    };
    await Posts.collection.insertMany(Object.values(posts));
  });

  const stored = async (post) => Posts.collection.findOne({ _id: post._id });

  it("only counts on a dry run", async () => {
    const before = await Posts.collection.find({}).sort({ _id: 1 }).toArray();
    const counts = await backfillPostFields(Posts, {});
    assert.deepEqual(counts, {
      eligible: 2,
      complete: 1,
      conflicting: 4,
      skipped: 4,
      copied: 0,
    });
    assert.deepEqual(
      await Posts.collection.find({}).sort({ _id: 1 }).toArray(),
      before,
    );
  });

  it("copies only missing fields, leaves disagreements alone, and changes nothing on a second pass", async () => {
    const counts = await backfillPostFields(Posts, { apply: true });
    assert.deepEqual(counts, {
      eligible: 2,
      complete: 1,
      conflicting: 4,
      skipped: 4,
      copied: 2,
    });

    assert.deepEqual(await stored(posts.oldOnly), {
      ...posts.oldOnly,
      format: "reel",
      publishedAt: at,
    });
    assert.deepEqual(await stored(posts.oldWithFormat), {
      ...posts.oldWithFormat,
      publishedAt: at,
    });
    for (const post of Object.values(posts).filter(
      (post) => post !== posts.oldOnly && post !== posts.oldWithFormat,
    )) {
      assert.deepEqual(await stored(post), post, post.refCode);
    }

    const again = await backfillPostFields(Posts, { apply: true });
    assert.deepEqual(again, {
      eligible: 0,
      complete: 3,
      conflicting: 4,
      skipped: 4,
      copied: 0,
    });
  });

  it("looks only at the listed posts", async () => {
    const counts = await backfillPostFields(Posts, {
      apply: true,
      ids: [String(posts.oldOnly._id)],
    });
    assert.deepEqual(counts, {
      eligible: 1,
      complete: 0,
      conflicting: 0,
      skipped: 0,
      copied: 1,
    });
    assert.deepEqual(await stored(posts.oldWithFormat), posts.oldWithFormat);
  });

  it("counts without writing when run as a command without --apply", async () => {
    const result = runScript(uri.replace("/?", `/${connection.name}?`));
    assert.equal(result.status, 0, result.stderr);
    assert.match(
      result.stdout,
      /dry run: \{"eligible":2,"complete":1,"conflicting":4,"skipped":4,"copied":0\}/,
    );
    assert.deepEqual(await stored(posts.oldOnly), posts.oldOnly);
  });

  it("does not copy over a post that changed after it was read", async () => {
    const read = await stored(posts.oldOnly);
    await Posts.collection.updateOne(
      { _id: posts.oldOnly._id },
      { $set: { kind: "story" } },
    );
    assert.equal(await copyMissingFields(Posts, read), false);
    assert.deepEqual(await stored(posts.oldOnly), {
      ...posts.oldOnly,
      kind: "story",
    });
  });

  it("does not overwrite a new field set after the post was read", async () => {
    for (const change of [{ format: "post" }, { publishedAt: later }]) {
      await Posts.collection.replaceOne(
        { _id: posts.oldOnly._id },
        posts.oldOnly,
      );
      const read = await stored(posts.oldOnly);
      await Posts.collection.updateOne(
        { _id: posts.oldOnly._id },
        { $set: change },
      );
      assert.equal(await copyMissingFields(Posts, read), false);
      assert.deepEqual(await stored(posts.oldOnly), {
        ...posts.oldOnly,
        ...change,
      });
    }
  });
});
