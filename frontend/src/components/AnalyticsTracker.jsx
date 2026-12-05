import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { analyticsConsent, updateAnalytics } from "../utils/siteAnalytics";

export default function AnalyticsTracker() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    updateAnalytics(pathname, analyticsConsent());
  }, [pathname]);

  return null;
}
