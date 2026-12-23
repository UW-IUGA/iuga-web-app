import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";

// Runs only against a real replica set. Start one with
// scripts/start-replica-set-mongodb.sh and pass SHOP_REPLSET_URI.
const replsetUri = process.env.SHOP_REPLSET_URI;
const run = replsetUri ? describe : describe.skip;

const seedScript = fileURLToPath(new URL("../scripts/seed-roles.mjs", import.meta.url));
const dbName = `seed_roles_test_${process.pid}_${Date.now()}`;
const scratchUri = replsetUri?.replace("/?", `/${dbName}?`);

function runSeed(args = []) {
  return spawnSync(process.execPath, [seedScript, ...args], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, DB_URI: scratchUri },
  });
}

run("seed-roles against a replica set", () => {
  let connection;
  let Role;
  let RoleAssignment;
  before(async () => {
    connection = await mongoose.createConnection(scratchUri).asPromise();
    Role = connection.model("Roles", schemas.Role);
    RoleAssignment = connection.model("RoleAssignments", schemas.RoleAssignment);
    await Role.init();
  });
  beforeEach(async () => {
    await Role.deleteMany({});
    await RoleAssignment.deleteMany({});
  });
  after(async () => {
    await connection.dropDatabase();
    await connection.close();
  });

  it("writes the seed roles and assignments, and a rerun with --if-empty keeps them", async () => {
    const first = runSeed();
    assert.equal(first.status, 0, first.stderr);
    const ids = (await Role.find().lean()).map((role) => String(role._id)).sort();
    assert.equal(ids.length, 5);
    assert.equal(await RoleAssignment.countDocuments(), 6);

    const rerun = runSeed(["--if-empty"]);
    assert.equal(rerun.status, 0, rerun.stderr);
    assert.match(rerun.stdout, /skipping/);
    assert.deepEqual((await Role.find().lean()).map((role) => String(role._id)).sort(), ids);
  });

  it("replaces a role that uses a seed role's name in another case, and keeps other roles", async () => {
    assert.equal(runSeed().status, 0);
    await Role.deleteOne({ name: "Treasurer" });
    await Role.create([{ name: "treasurer", desc: "Local role" }, { name: "Historian", desc: "Local role" }]);

    const result = runSeed();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual((await Role.find().lean()).map((role) => role.name).sort(), [
      "Events Chair", "Historian", "Merch Lead", "President", "Retired Role", "Treasurer",
    ]);
  });
});
