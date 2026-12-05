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
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    updateAnalytics(pathname, consent);
  }, [pathname, consent]);

  if (!analyticsEnabled() || !showSettings) return null;

  function choose(choice) {
    saveAnalyticsConsent(choice);
    setConsent(choice);
    setOpen(false);
  }

  return (
    <section aria-label="Analytics settings">
      {consent === null || open ? (
        <>
          <p>
            Allow Google Analytics to measure public page visits and shop
            activity? You can change your choice anytime.
          </p>
          <button type="button" onClick={() => choose("yes")}>
            Allow analytics
          </button>
          <button type="button" onClick={() => choose("no")}>
            Decline analytics
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)}>
          Analytics settings
        </button>
      )}
    </section>
  );
}
