import assert from "node:assert/strict";
import { it } from "node:test";
import { confirmHold } from "../routes/api/v1/utils/shopCheckoutStore.js";
import { HttpError } from "../errorUtil.js";

const nowMs = Date.parse("2026-12-09T20:00:00Z");
const holdId = "64b000000000000000000001";
const userId = "64b000000000000000000002";
const catalogId = "finals-care-bags-2026";

function modelsWith(hold) {
  const calls = [];
  const models = {
    InventoryHold: {
      startSession: async () => ({ withTransaction: (work) => work(), endSession: async () => {} }),
      findOne(filter) {
        const { _id, userId, "catalog.id": catalogId } = filter;
        return { lean: async () => hold._id === _id && hold.userId === userId && hold.catalog.id === catalogId ? hold : null };
      },
      findOneAndUpdate: () => { calls.push("change hold"); throw new Error("must not change a refused hold"); },
    },
    User: {
      findById: () => { calls.push("read profile"); throw new Error("must not read the profile for a refused hold"); },
    },
    Order: {
      create: () => { calls.push("create purchase"); throw new Error("must not create a purchase for a refused hold"); },
    },
  };
  return { calls, models };
}

for (const [caseName, drop, status, expiresAt, expectedStatus] of [
  ["an active hold from an older drop", "fall-2026", "active", nowMs + 1000, 404],
  ["an expired hold from an older drop", "fall-2026", "active", nowMs - 1000, 404],
  ["a confirmed hold from this drop", catalogId, "confirmed", nowMs + 1000, 409],
]) {
  it(`does not touch checkout data when asked to confirm ${caseName}`, async () => {
    const { models, calls } = modelsWith({ _id: holdId, userId, catalog: { id: drop }, status, expiresAt: new Date(expiresAt) });
    await assert.rejects(
      confirmHold(models, { holdId, catalogId, userId, nowMs, venmoUsername: "care.bag", phoneNumber: "2065550123" }),
      (error) => error instanceof HttpError && error.status === expectedStatus,
    );
    assert.deepEqual(calls, []);
  });
}
