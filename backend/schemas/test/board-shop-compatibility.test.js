import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";
import * as schemas from "../index.js";

test("the domain index exposes active schemas without retired definitions", () => {
  for (const name of ["EventRequest", "EventReview", "Officer", "Organization", "Participant", "Feedback", "EventHost"]) {
    assert.equal(Object.hasOwn(schemas, name), false, name);
  }
  for (const path of ["eHost", "eParticipants", "eShowParticipants", "eRsvpEnabled", "rsvpQuestions"]) {
    assert.equal(schemas.Event.path(path), undefined, path);
  }
  for (const path of ["uId", "uPrivate", "uType"]) {
    assert.equal(schemas.User.path(path), undefined, path);
  }
  assert.equal(schemas.Committee.path("cmeMembers"), undefined);
  assert.ok(schemas.InventoryHold.path("lines").schema === schemas.LineItem);
  assert.ok(schemas.Order.path("lines").schema === schemas.LineItem);
  assert.equal(schemas.Event.path("eUnpublishedAt"), undefined);
});

const Role = mongoose.model("Roles", schemas.Role);
const RoleAssignment = mongoose.model("RoleAssignments", schemas.RoleAssignment);
const InventoryHold = mongoose.model("InventoryHolds", schemas.InventoryHold);
const Order = mongoose.model("Orders", schemas.Order);
const studentId = new mongoose.Types.ObjectId();
const officerId = new mongoose.Types.ObjectId();
const confirmedAt = new Date("2026-11-05T18:00:00Z");

function checkoutPurchase() {
  return {
    holdId: new mongoose.Types.ObjectId(),
    userId: studentId,
    catalog: { id: "fall-merch", version: "v1" },
    payment: { status: "paid", venmoUsername: "example-student", receivedCents: null },
    lines: [{ sku: "crewneck", name: "Crewneck", size: "M", quantity: 1, unitPriceCents: 3200 }],
    totalCents: 3200,
    confirmedAt,
  };
}

test("board roles retain permissions and assignment lifecycle data", async () => {
  const permissions = ["users.roles.manage", "events.requests.manage", "shop.purchases.review"];
  const role = new Role({ name: "Board officer", permissions });
  await role.validate();
  assert.deepEqual(role.toObject().permissions, permissions);
  assert.equal(role.isActive, true);

  const lifecycle = {
    userId: studentId,
    roleId: role._id,
    assignedBy: officerId,
    committeeId: new mongoose.Types.ObjectId(),
    expiresAt: new Date("2027-06-30T00:00:00Z"),
    deactivated: { by: officerId, at: new Date("2026-11-06T18:00:00Z") },
  };
  const assignment = new RoleAssignment(lifecycle);
  await assignment.validate();
  const stored = assignment.toObject();
  for (const field of Object.keys(lifecycle)) {
    assert.deepEqual(stored[field], lifecycle[field], field);
  }
});

test("existing purchases keep checkout data and receive safe review defaults", async () => {
  const existing = checkoutPurchase();
  const purchase = Order.hydrate(existing);
  await purchase.validate();
  const stored = purchase.toObject();
  for (const field of Object.keys(existing)) {
    assert.deepEqual(stored[field], existing[field], field);
  }
  assert.deepEqual(stored.review, { revision: 0, history: [] });
  assert.equal(stored.payment.receivedCents, null);
  assert.equal(stored.followUp, null);
  assert.equal(stored.pickup, null);
});

test("shop holds retain the reservation needed to confirm a purchase", async () => {
  const purchase = checkoutPurchase();
  const reservation = {
    userId: purchase.userId,
    catalog: purchase.catalog,
    lines: purchase.lines,
    status: "confirmed",
    expiresAt: new Date("2026-11-05T18:15:00Z"),
    orderId: new mongoose.Types.ObjectId(),
  };
  const hold = new InventoryHold(reservation);
  await hold.validate();
  const stored = hold.toObject();
  for (const field of Object.keys(reservation)) {
    assert.deepEqual(stored[field], reservation[field], field);
  }
});

test("purchase reviews retain payment, follow-up, pickup, and officer history", async () => {
  const history = [
    { kind: "payment", from: "pending", to: "paid", changedBy: officerId, at: confirmedAt, afterPickup: false },
    { kind: "amount_received", from: "none", to: "3200", changedBy: officerId, at: confirmedAt },
    { kind: "follow_up", from: "none", to: "contacted", changedBy: officerId, at: confirmedAt },
    { kind: "pickup", from: "not_picked_up", to: "picked_up", changedBy: officerId, at: confirmedAt },
    { kind: "note", title: "Receipt checked", note: "Confirmed in Venmo", changedBy: officerId, at: confirmedAt },
  ];
  const review = {
    payment: { ...checkoutPurchase().payment, receivedCents: 3200 },
    followUp: { status: null, updatedBy: officerId, updatedAt: confirmedAt },
    pickup: { at: confirmedAt, by: officerId },
    review: { revision: 5, history },
  };
  const purchase = new Order({ ...checkoutPurchase(), ...review });
  await purchase.validate();
  const stored = purchase.toObject();
  for (const field of Object.keys(review)) {
    assert.deepEqual(stored[field], review[field], field);
  }
});

test("invalid review amounts and unattributed history are rejected", async () => {
  const purchase = new Order({
    ...checkoutPurchase(),
    payment: { ...checkoutPurchase().payment, receivedCents: -1 },
    review: { history: [{ kind: "payment", from: "pending", to: "paid", at: confirmedAt }] },
  });
  await assert.rejects(purchase.validate(), (error) => {
    assert.ok(error.errors["payment.receivedCents"]);
    assert.ok(error.errors["review.history.0.changedBy"]);
    return true;
  });
});
