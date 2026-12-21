/*
Purpose: Seed a LOCAL development database with fictional officer roles and role assignments, so the
         Member Roles admin page has data to show.
Usage:   DB_URI=<local uri> node backend/scripts/seed-roles.mjs [--if-empty]
         --if-empty skips the run when seeded roles already exist, preserving edits made to them,
         unless their assigned students were removed (e.g. by a manual shop seed reset).
         Without it, the script always resets the seeded roles and their assignments.
         npm start runs it with --if-empty on every local start.
Marks:   Seed roles have seed: true. Seed users have an email of the form
         "seed-*@example.com", the same students the shop seed writes.
Safety:  Refuses any DB_URI whose host is not loopback.
*/

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import * as schemas from "../schemas/index.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const ROLES = [
  {
    key: "seed-president",
    name: "President",
    desc: "Seeded role with every permission.",
    permissions: [
      "users.roles.manage",
      "events.requests.manage",
      "events.leadership.approve",
      "events.finance.manage",
      "events.purchases.complete",
      "shop.purchases.review",
    ],
  },
  {
    key: "seed-shop-lead",
    name: "Merch Lead",
    desc: "Seeded role that reviews shop orders and pickups.",
    permissions: ["shop.purchases.review"],
  },
  {
    key: "seed-treasurer",
    name: "Treasurer",
    desc: "Seeded role for event finances.",
    permissions: ["events.finance.manage", "events.purchases.complete"],
  },
  {
    key: "seed-events-chair",
    name: "Events Chair",
    desc: "Seeded role for event requests.",
    permissions: ["events.requests.manage"],
  },
  {
    key: "seed-retired",
    name: "Retired Role",
    desc: "Seeded inactive role; grants nothing.",
    permissions: ["shop.purchases.review"],
    isActive: false,
  },
];

const STUDENTS = [
  { key: "etran", first: "Emily", last: "Tran" },
  { key: "mreyes", first: "Marcus", last: "Reyes" },
  { key: "praman", first: "Priya", last: "Raman" },
  { key: "smensah", first: "Samuel", last: "Mensah" },
  { key: "hkim", first: "Hannah", last: "Kim" },
];

// Covers an active assignment, a deactivated one, and an expired one.
const ASSIGNMENTS = [
  { student: "etran", role: "seed-president" },
  { student: "mreyes", role: "seed-shop-lead" },
  { student: "praman", role: "seed-treasurer" },
  { student: "smensah", role: "seed-events-chair" },
  { student: "hkim", role: "seed-shop-lead", isActive: false },
  { student: "hkim", role: "seed-events-chair", expiresInDays: -3 },
];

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
  const User = mongoose.model("Users", schemas.User);
  const Role = mongoose.model("Roles", schemas.Role);
  const RoleAssignment = mongoose.model("RoleAssignments", schemas.RoleAssignment);

  try {
    await Promise.all([User.init(), Role.init(), RoleAssignment.init()]);
    const existing = await Role.find({ seed: true }).select("_id").lean();
    // A manual shop seed reset recreates the students, which orphans their assignments; reseed then.
    const assignedUserIds = await RoleAssignment.distinct("userId", { roleId: { $in: existing.map((role) => role._id) } });
    const liveUsers = await User.countDocuments({ _id: { $in: assignedUserIds } });
    if (ifEmpty && existing.length > 0 && liveUsers === assignedUserIds.length) {
      console.log(`[seed] seeded roles already exist in ${mongoose.connection.name}; skipping. Run npm run seed:roles to reset them.`);
      return;
    }

    // Role names are unique ignoring case, so a real role with a seed name would stop the insert halfway.
    const clashes = await Role.find({ seed: { $ne: true }, name: { $in: ROLES.map((role) => role.name) } })
      .collation({ locale: "en", strength: 2 })
      .select("name")
      .lean();
    if (clashes.length > 0) {
      const names = clashes.map((role) => `"${role.name}"`).join(", ");
      throw new Error(`Not seeding roles: ${names} already exists and is not a seed role. Rename it, then run npm run seed:roles.`);
    }

    await RoleAssignment.deleteMany({ roleId: { $in: existing.map((role) => role._id) } });
    await Role.deleteMany({ seed: true });

    // Shares students with the shop seed; whichever runs first creates them.
    const users = new Map();
    for (const s of STUDENTS) {
      const user = await User.findOneAndUpdate(
        { email: `seed-${s.key}@example.com` },
        {
          $setOnInsert: {
            name: { first: s.first, last: s.last, display: `${s.first} ${s.last}` },
            email: `seed-${s.key}@example.com`,
          },
        },
        { upsert: true, returnDocument: "after" }
      ).lean();
      users.set(s.key, user);
    }

    const roles = await Role.insertMany(ROLES.map(({ key, ...role }) => ({ ...role, seed: true })));
    const roleByKey = new Map(roles.map((role, index) => [ROLES[index].key, role]));
    const now = Date.now();
    await RoleAssignment.insertMany(
      ASSIGNMENTS.map((a) => ({
        userId: users.get(a.student)._id,
        roleId: roleByKey.get(a.role)._id,
        deactivated: a.isActive === false ? { by: null, at: new Date(now - DAY_MS) } : null,
        expiresAt: a.expiresInDays != null ? new Date(now + a.expiresInDays * DAY_MS) : null,
      }))
    );
    console.log(`[seed] ${roles.length} roles and ${ASSIGNMENTS.length} role assignments written to ${mongoose.connection.name}.`);
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(`[seed] ${error.message}`);
    process.exit(1);
  });
}
