/*
 * Purpose: Remember which tracked link brought a student to the shop, and the answers the checkout offers to
 *          "How did you hear about this sale?", so officers can see which social posts led to orders.
 * Authentication/Authorization Requirements: None; the codes are not secret and only label an order.
 * Expected Request Information: The shop page's query string (?from=<code>).
 * Expected Response Information: The remembered code for this browser tab, or null.
 *
 * The server checks the code again (normalizeReferral in backend/routes/api/v1/utils/shopInsights.js).
 */

const STORAGE_KEY = "iuga.shop.referral";
const REFERRAL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

// Mirrors HEARD_FROM in backend/routes/api/v1/utils/shopInsights.js.
export const HEARD_FROM_CHOICES = [
  { value: "instagram", label: "Instagram" },
  { value: "discord", label: "Discord" },
  { value: "friend", label: "A friend" },
  { value: "class", label: "A class or professor" },
  { value: "email", label: "Email or newsletter" },
  { value: "other", label: "Somewhere else" },
];

// Saves ?from=<code> for the rest of this tab's visit. A later tracked link replaces an earlier one.
export function captureReferral(search) {
  const code = new URLSearchParams(search).get("from")?.trim().toLowerCase();
  if (!code || !REFERRAL_PATTERN.test(code)) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Storage can be off (private mode); the order is then simply not linked to a post.
  }
}

export function readReferral() {
  try {
    const code = window.sessionStorage.getItem(STORAGE_KEY);
    return code && REFERRAL_PATTERN.test(code) ? code : null;
  } catch {
    return null;
  }
}
