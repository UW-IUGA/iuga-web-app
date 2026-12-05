import { useLayoutEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  analyticsConsent,
  analyticsEnabled,
  saveAnalyticsConsent,
  updateAnalytics,
} from "../utils/siteAnalytics";

export default function AnalyticsSettings({ showSettings }) {
  const { pathname } = useLocation();
  const [consent, setConsent] = useState(analyticsConsent);

  useLayoutEffect(() => {
    updateAnalytics(pathname, consent);
  }, [pathname, consent]);

  if (!analyticsEnabled() || !showSettings) return null;

  const tracking = consent !== "no";

  function choose(choice) {
    saveAnalyticsConsent(choice);
    setConsent(choice);
  }

  return (
    <section aria-label="Analytics settings">
      <p>
        {tracking
          ? "This site uses Google Analytics to count public page visits and shop activity."
          : "Google Analytics is turned off for this browser."}
      </p>
      <button type="button" onClick={() => choose(tracking ? "no" : "yes")}>
        {tracking ? "Turn off analytics" : "Turn on analytics"}
      </button>
    </section>
  );
}
