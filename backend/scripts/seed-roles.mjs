/*
Purpose: Seed a LOCAL development database with fictional officer roles and role assignments, so the
         Member Roles admin page has data to show.
Usage:   DB_URI=<local uri> [SEED_ROLES_EMAIL=<your UW email>] node backend/scripts/seed-roles.mjs [--if-empty]
         --if-empty skips the run when seeded roles already exist, preserving edits made to them,
         unless their assigned students were removed (e.g. by a manual shop seed reset).
         Without it, the script always resets the seeded roles and their assignments.
         npm start runs it with --if-empty when SEED_ROLES=1 is set in backend/env/.env.dev.
         SEED_ROLES_EMAIL gives that local account the seeded President role (every run, even a skipped
         one), so with DEV_GRANT_ALL_PERMISSIONS off you can still open Roles and give yourself other
         seeded roles to test what each permission unlocks. The account must have signed in once.
Marks:   Seed roles have a roleKey starting with "seed-". Seed users have uNetId "seed-*" and an
         @example.com email, the same students the shop seed writes.
Safety:  Refuses any DB_URI whose host is not loopback.
*/

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { roleAssignmentsSchema, rolesSchema, usersSchema } from "../schemas/schemas.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const ROLES = [
  {
    roleKey: "seed-president",
    roleName: "President",
    roleDescription: "Seeded role with every permission.",
    permissions: [
      "users.roles.manage",
      "events.requests.manage",
      "events.leadership.approve",
      "events.finance.manage",
      "events.purchases.complete",
      "events.participants.manage",
      "feedback.manage",
      "shop.purchases.review",
    ],
  },
  {
    roleKey: "seed-shop-lead",
    roleName: "Merch Lead",
    roleDescription: "Seeded role that reviews shop orders and pickups.",
    permissions: ["shop.purchases.review"],
  },
  {
    roleKey: "seed-treasurer",
    roleName: "Treasurer",
    roleDescription: "Seeded role for event finances.",
    permissions: ["events.finance.manage", "events.purchases.complete"],
  },
  {
    roleKey: "seed-events-chair",
    roleName: "Events Chair",
    roleDescription: "Seeded role for event requests and attendees.",
    permissions: ["events.requests.manage", "events.participants.manage"],
  },
  {
    roleKey: "seed-roles-manager",
    roleName: "Roles Manager",
    roleDescription: "Seeded role that only assigns roles.",
    permissions: ["users.roles.manage"],
  },
  {
    roleKey: "seed-feedback",
    roleName: "Student Voice Lead",
    roleDescription: "Seeded role that reads student feedback.",
    permissions: ["feedback.manage"],
  },
  {
    roleKey: "seed-events-lead",
    roleName: "Leadership Approver",
    roleDescription: "Seeded role that approves event requests.",
    permissions: ["events.leadership.approve"],
  },
  {
    roleKey: "seed-member",
    roleName: "General Member",
    roleDescription: "Seeded active role with no permissions.",
    permissions: [],
  },
  {
    roleKey: "seed-retired",
    roleName: "Retired Role",
    roleDescription: "Seeded inactive role; grants nothing.",
    permissions: ["feedback.manage"],
    isActive: false,
  },
];

const STUDENTS = [
  { key: "etran", first: "Emily", last: "Tran" },
  { key: "mreyes", first: "Marcus", last: "Reyes" },
  { key: "praman", first: "Priya", last: "Raman" },
  { key: "smensah", first: "Samuel", last: "Mensah" },
  { key: "hkim", first: "Hannah", last: "Kim" },
  { key: "jlopez", first: "Julia", last: "Lopez" },
  { key: "aokoro", first: "Adaeze", last: "Okoro" },
  { key: "wchen", first: "Wei", last: "Chen" },
  { key: "dpatel", first: "Dev", last: "Patel" },
  { key: "rsato", first: "Rin", last: "Sato" },
];

// Covers single and multiple roles, a deactivated assignment, an expired one, a term ending tomorrow, a role
// with no permissions, an inactive role, and a member (rsato) with no roles at all.
const ASSIGNMENTS = [
  { student: "etran", role: "seed-president" },
  { student: "mreyes", role: "seed-shop-lead" },
  { student: "praman", role: "seed-treasurer" },
  { student: "smensah", role: "seed-events-chair" },
  { student: "hkim", role: "seed-shop-lead", isActive: false },
  { student: "hkim", role: "seed-events-chair", expiresInDays: -3 },
  { student: "jlopez", role: "seed-roles-manager" },
  { student: "jlopez", role: "seed-shop-lead" },
  { student: "jlopez", role: "seed-feedback" },
  { student: "aokoro", role: "seed-member" },
  { student: "aokoro", role: "seed-retired" },
  { student: "wchen", role: "seed-shop-lead", expiresInDays: 1 },
  { student: "dpatel", role: "seed-events-lead", expiresInDays: 120 },
  { student: "dpatel", role: "seed-treasurer" },
];

/*
 * @behavior Gives the local account with this email an active seeded President assignment, unless it has one.
 *           Says so, and changes nothing, when no account has that email yet.
 */
async function assignDeveloper({ Users, Roles, RoleAssignments, email }) {
  if (!email) return;
  const user = await Users.findOne({ uEmail: email.trim() }).select("_id").lean();
  if (!user) {
    console.log(`[seed] no local account has the email ${email} yet; sign in once, then restart or run npm run seed:roles.`);
    return;
  }
  const president = await Roles.findOne({ roleKey: "seed-president" }).select("_id").lean();
  if (!president) return;
  const active = await RoleAssignments.exists({ userId: user._id, roleId: president._id, isActive: true });
  if (!active) {
    await RoleAssignments.create({ userId: user._id, roleId: president._id });
  }
  console.log(`[seed] ${email} holds the seeded President role.`);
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
  const Roles = mongoose.model("Roles", rolesSchema);
  const RoleAssignments = mongoose.model("RoleAssignments", roleAssignmentsSchema);

  try {
    await Promise.all([Users.init(), Roles.init(), RoleAssignments.init()]);
    const existing = await Roles.find({ roleKey: /^seed-/ }).select("_id").lean();
    // A manual shop seed reset recreates the students, which orphans their assignments; reseed then.
    const assignedUserIds = await RoleAssignments.distinct("userId", { roleId: { $in: existing.map((role) => role._id) } });
    const liveUsers = await Users.countDocuments({ _id: { $in: assignedUserIds } });
    if (ifEmpty && existing.length > 0 && liveUsers === assignedUserIds.length) {
      console.log(`[seed] seeded roles already exist in ${mongoose.connection.name}; skipping. Run npm run seed:roles to reset them.`);
      await assignDeveloper({ Users, Roles, RoleAssignments, email: process.env.SEED_ROLES_EMAIL });
      return;
    }

    await RoleAssignments.deleteMany({ roleId: { $in: existing.map((role) => role._id) } });
    await Roles.deleteMany({ roleKey: /^seed-/ });

    // Shares students with the shop seed; whichever runs first creates them.
    const users = new Map();
    for (const s of STUDENTS) {
      const user = await Users.findOneAndUpdate(
        { uNetId: `seed-${s.key}` },
        {
          $setOnInsert: {
            uFirstName: s.first,
            uLastName: s.last,
            uDisplayName: `${s.first} ${s.last}`,
            uEmail: `${s.key}@example.com`,
            uNetId: `seed-${s.key}`,
          },
        },
        { upsert: true, returnDocument: "after" }
      ).lean();
      users.set(s.key, user);
    }

    const roles = await Roles.insertMany(ROLES);
    const roleByKey = new Map(roles.map((role) => [role.roleKey, role]));
    const now = Date.now();
    await RoleAssignments.insertMany(
      ASSIGNMENTS.map((a) => ({
        userId: users.get(a.student)._id,
        roleId: roleByKey.get(a.role)._id,
        isActive: a.isActive ?? true,
        deactivatedAt: a.isActive === false ? new Date(now - DAY_MS) : null,
        expiresAt: a.expiresInDays != null ? new Date(now + a.expiresInDays * DAY_MS) : null,
      }))
    );
    console.log(`[seed] ${roles.length} roles and ${ASSIGNMENTS.length} role assignments written to ${mongoose.connection.name}.`);
    await assignDeveloper({ Users, Roles, RoleAssignments, email: process.env.SEED_ROLES_EMAIL });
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
