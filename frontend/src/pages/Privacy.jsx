import { useState } from "react";
import PageHeader from "../components/PageHeader";
import {
  analyticsConsent,
  analyticsEnabled,
  saveAnalyticsConsent,
} from "../utils/siteAnalytics";

function PrivacyPage() {
  const [consent, setConsent] = useState(analyticsConsent);
  const tracking = consent !== "no";

  function toggleAnalytics() {
    const choice = tracking ? "no" : "yes";
    saveAnalyticsConsent(choice);
    setConsent(choice);
  }

  return (
    <div className="baseContainer">
      <main className="privacy">
        <PageHeader
          title="Privacy"
          intro="How iuga.info uses Google Analytics. This site is run by IUGA, a registered student organization, not by the University of Washington."
        />

        <section className="privacy__section" aria-labelledby="privacy-measure">
          <h2 id="privacy-measure">What we count</h2>
          <p>
            We use Google Analytics to count visits to our public pages: Home,
            Events, Resources, Get Involved, About, Elections, and Shop. On the
            Shop page we also count which products were seen and when someone
            starts checkout. These counts show us which events and resources
            students find useful.
          </p>
        </section>

        <section
          className="privacy__section"
          aria-labelledby="privacy-excluded"
        >
          <h2 id="privacy-excluded">What we leave out</h2>
          <p>
            Sign-in, Student Voice, checkout, and admin pages send nothing to
            Google Analytics. We send only the page address, without anything
            after it such as search terms or order details. Google&apos;s
            advertising features are turned off.
          </p>
        </section>

        <section className="privacy__section" aria-labelledby="privacy-cookies">
          <h2 id="privacy-cookies">Cookies</h2>
          <p>
            Google Analytics stores cookies in your browser to tell visits
            apart. Google handles this data under{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noreferrer"
            >
              its privacy policy
            </a>
            .
          </p>
        </section>

        <section className="privacy__section" aria-labelledby="privacy-choices">
          <h2 id="privacy-choices">Your choice</h2>
          {analyticsEnabled() && (
            <p>
              Analytics is {tracking ? "on" : "off"} in this browser.{" "}
              <button
                type="button"
                className="pill-button privacy__toggle"
                onClick={toggleAnalytics}
              >
                {tracking ? "Turn off analytics" : "Turn on analytics"}
              </button>
            </p>
          )}
          <p>
            To block Google Analytics on every site, use{" "}
            <a
              href="https://tools.google.com/dlpage/gaoptout"
              target="_blank"
              rel="noreferrer"
            >
              Google&apos;s opt-out browser add-on
            </a>
            . Questions? Email <a href="mailto:iuga@uw.edu">iuga@uw.edu</a>.
          </p>
        </section>
      </main>
    </div>
  );
}

export default PrivacyPage;
