// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let analytics;

const disableKey = "ga-disable-G-ZJHJMRR21Y";

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("PROD", true);
  vi.stubEnv("VITE_ENABLE_ANALYTICS", "true");
  analytics = await import("./siteAnalytics");
});

afterEach(() => {
  document.getElementById("iuga-analytics-tag")?.remove();
  delete window.dataLayer;
  delete window.gtag;
  delete window[disableKey];
  window.history.replaceState(null, "", "/");
  vi.unstubAllEnvs();
});

it("loads Google for visitors who have not made a choice", () => {
  analytics.updateAnalytics("/", null);
  expect(document.getElementById("iuga-analytics-tag")).not.toBeNull();
  expect(window[disableKey]).toBe(false);
});

it("does not load Google after opt-out or when the deployment flag is disabled", () => {
  analytics.updateAnalytics("/shop", "no");
  vi.stubEnv("VITE_ENABLE_ANALYTICS", "false");
  analytics.updateAnalytics("/shop", "yes");
  expect(document.getElementById("iuga-analytics-tag")).toBeNull();
  expect(window.dataLayer).toBeUndefined();
});

it("sends only allowlisted page views and shop events without query strings or checkout identifiers", () => {
  window.history.replaceState(null, "", "/shop?from=private-value#details");
  analytics.updateAnalytics("/shop", "yes");
  analytics.updateAnalytics("/shop", "yes");
  analytics.trackProductView("bag");
  analytics.trackCheckoutStart();
  analytics.updateAnalytics("/shop/checkout/private-hold", "yes");
  expect(window[disableKey]).toBe(true);
  analytics.updateAnalytics("/student-voice", "yes");
  analytics.updateAnalytics("/admin", "yes");
  analytics.updateAnalytics("/shop", "no");
  analytics.trackCheckoutStart();
  const events = window.dataLayer
    .map((args) => Array.from(args))
    .filter(([type]) => type === "event");
  expect(events.map(([, name]) => name)).toEqual([
    "page_view",
    "view_item",
    "begin_checkout",
  ]);
  expect(
    events.every(
      ([, , payload]) =>
        payload.page_location === `${window.location.origin}/shop`,
    ),
  ).toBe(true);
});
