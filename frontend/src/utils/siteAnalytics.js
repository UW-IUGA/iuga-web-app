const measurementId = "G-R1KY8FTRQE";
const disableKey = `ga-disable-${measurementId}`;
const storageKey = "iuga-analytics-consent";
const publicPaths = new Set([
  "/",
  "/about",
  "/events",
  "/resources",
  "/get-involved",
  "/elections",
  "/electionfaq",
  "/shop",
]);

export function analyticsEnabled() {
  return (
    import.meta.env.PROD && import.meta.env.VITE_ENABLE_ANALYTICS === "true"
  );
}

let visitChoice = null;

export function analyticsConsent() {
  try {
    return localStorage.getItem(storageKey) ?? visitChoice;
  } catch {
    return visitChoice;
  }
}

export function saveAnalyticsConsent(choice) {
  visitChoice = choice;
  try {
    localStorage.setItem(storageKey, choice);
  } catch {
    // Storage can be blocked; the choice still applies for this visit.
  }
}

function tag() {
  window.dataLayer.push(arguments);
}

let lastPage;

export function updateAnalytics(pathname, consent) {
  const allowed =
    analyticsEnabled() && consent !== "no" && publicPaths.has(pathname);
  window[disableKey] = !allowed;
  if (!allowed) {
    lastPage = undefined;
    return;
  }

  if (!document.getElementById("iuga-analytics-tag")) {
    window.dataLayer ??= [];
    window.gtag = tag;
    tag("js", new Date());
    tag("config", measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: window.location.origin + pathname,
      page_referrer: "",
    });
    const script = document.createElement("script");
    script.id = "iuga-analytics-tag";
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.append(script);
  }

  if (lastPage !== pathname) {
    lastPage = pathname;
    tag("event", "page_view", {
      page_location: window.location.origin + pathname,
      page_referrer: "",
    });
  }
}

function trackShopEvent(name, parameters = {}) {
  if (
    !analyticsEnabled() ||
    window[disableKey] ||
    lastPage !== "/shop" ||
    window.location.pathname !== "/shop"
  )
    return;
  tag("event", name, {
    ...parameters,
    page_location: `${window.location.origin}/shop`,
    page_referrer: "",
  });
  return true;
}

export function trackProductView(sku) {
  return trackShopEvent("view_item", { items: [{ item_id: sku }] });
}

export function trackCheckoutStart() {
  trackShopEvent("begin_checkout");
}
