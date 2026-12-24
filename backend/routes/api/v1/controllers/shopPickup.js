/*
Purpose: Read and change where and when buyers pick up shop orders, so officers update pickup without a deploy.

Authentication/Authorization Requirements:
- GET /pickup: None (buyers see it at checkout and on the order confirmation)
- PUT /pickup: the shop.purchases.review permission, checked on every request

Expected Request Information:
- GET /pickup: None
- PUT /pickup: body { location, room?, slots: [{ date, startMinute, endMinute }] }
  (location and room are up to 80 characters; location is required when there are slots; up to 12 slots; date is a
  Pacific YYYY-MM-DD from today on; minutes are after Pacific midnight and a slot ends after it starts)

Expected Response Information:
- 200 { status: "success", pickup: { location, room, slots: [{ date, startMinute, endMinute }] } }
  (only days from today on, soonest first)
  - 400 Invalid input
  - 401 Not authenticated
  - 403 Not authorized
  - 500 Database failure
Responses are not cached.
*/

import express from "express";
import { sendError } from "../helpers/sendError.js";
import { sendSuccess } from "../helpers/sendSuccess.js";
import { requirePermission } from "../utils/auth.js";
import * as defaultPickupStore from "../../../../shop/pickup.js";
import { readPickupSchedule, upcomingPickup } from "../../../../shop/pickup.js";

/**
 * @behavior Router for the pickup schedule routes, mounted under /shop.
 * @param options.pickupStore — find and save functions; defaults to the MongoDB-backed store
 * @param options.now — clock function returning the current time in milliseconds
 */
export function createShopPickupRouter({ pickupStore = defaultPickupStore, now = Date.now } = {}) {
  const router = express.Router();

  router.use("/pickup", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/pickup", async (req, res) => {
    try {
      const settings = await pickupStore.findPickupSchedule(req.models);
      return sendSuccess(res, { pickup: upcomingPickup(settings, now()) });
    } catch (failure) {
      console.error(failure);
      return sendError(res, 500);
    }
  });

  router.put("/pickup", requirePermission("shop.purchases.review"), async (req, res) => {
    const nowMs = now();
    const { fields, error } = readPickupSchedule(req.body, nowMs);
    if (error) return sendError(res, 400, error);
    try {
      const saved = await pickupStore.savePickupSchedule(req.models, fields);
      return sendSuccess(res, { pickup: upcomingPickup(saved, nowMs) });
    } catch (failure) {
      console.error(failure);
      return sendError(res, 500);
    }
  });

  return router;
}
