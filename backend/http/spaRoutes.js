/*
 * Purpose: Serve the compiled SPA shell for browser routes that may be loaded directly.
 * Auth/Authorization Requirements: None; route access remains enforced by API middleware.
 * Expected Request: A GET request for one of the frontend's client-side routes.
 * Expected Response: The compiled frontend index.html document.
 */

import express from "express";
import { fileURLToPath } from "node:url";

export const SPA_ROUTES = [
  "/",
  "/events",
  "/events/past",
  "/events/past/:id",
  "/resources",
  "/student-voice",
  "/shop",
  // Officer admin pages. Mirrors ADMIN_SECTIONS in frontend/src/adminSections.js, which this server list
  // cannot import; a new admin page needs its path added in both places.
  "/admin",
  "/admin/shop/orders",
  "/admin/shop/pickup",
  "/admin/shop/insights",
  "/admin/shop/schedule",
  "/admin/members/roles",
  "/elections",
  "/electionfaq",
  "/about",
  "/get-involved",
  "/privacy",
  "/contact",
  // Hold ids are MongoDB ObjectIds: 24 hex characters.
  "/shop/checkout/:holdId([a-f0-9]{24})",
];

export function createSpaRouter({ indexPath }) {
  const router = express.Router();
  const shellPath = indexPath instanceof URL ? fileURLToPath(indexPath) : indexPath;

  router.get(SPA_ROUTES, (req, res, next) => {
    res.sendFile(shellPath, next);
  });

  return router;
}
