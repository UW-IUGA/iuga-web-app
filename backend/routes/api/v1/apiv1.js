import express from "express";
var router = express.Router();

import usersRouter from "./controllers/user.js";
import eventsRouter from "./controllers/events.js";
import feedbackRouter from "./controllers/feedback.js";
import rolesRouter from "./controllers/roles.js";
import eventRequestsRouter from "./controllers/eventRequests.js";
import recruitmentRouter from "./controllers/recruitment.js";
import { createShopRouter } from "./controllers/shop.js";
import { loadFundraiserCatalog } from "./utils/shopCatalog.js";
import { createStripeClient } from "./utils/stripeClient.js";

router.use("/user", usersRouter);
router.use("/events", eventsRouter);
router.use("/feedback", feedbackRouter);
router.use("/roles", rolesRouter);
router.use("/event-requests", eventRequestsRouter);
router.use("/recruitment", recruitmentRouter);
router.use(
  "/shop",
  createShopRouter({
    stripe: createStripeClient(),
    catalog: loadFundraiserCatalog(),
    returnBaseUrl: process.env.SHOP_RETURN_BASE_URL,
    // Keep off in production until the production database is a replica set and its
    // replica-set tests pass. Holds use transactions, so enable this only where one is running.
    manualCheckoutExposed: process.env.SHOP_MANUAL_CHECKOUT_EXPOSED === "true",
  }),
);

export default router;
