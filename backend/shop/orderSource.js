/*
 * Purpose: Where a shop order came from: the tracked-link code the shop page was opened with (?from=) and
 *          the buyer's answer to "How did you hear about this sale?".
 * Authentication/Authorization Requirements: None here; checkout confirmation checks the buyer.
 * Expected Request Information: Raw values from the checkout request body.
 * Expected Response Information: A clean value to store, or null.
 */

// What a buyer may answer to "How did you hear about this sale?". Mirrored in the Order schema’s heardFrom field.
export const HEARD_FROM = ["instagram", "discord", "friend", "class", "email", "other"];

const REFERRAL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

// A tracked-link code as the shop page received it (?from=), or null when it is missing or malformed.
// Malformed codes are dropped rather than refused, so a mistyped link never blocks a purchase.
export function normalizeReferral(value) {
  if (typeof value !== "string") return null;
  const code = value.trim().toLowerCase();
  return REFERRAL_PATTERN.test(code) ? code : null;
}

export function normalizeHeardFrom(value) {
  return HEARD_FROM.includes(value) ? value : null;
}
