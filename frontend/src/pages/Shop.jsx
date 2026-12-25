/*
Purpose: The shop between sales: past drops to look at, and where to hear about the next one.
*/
import { useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";
import { format, parseISO } from "date-fns";
import { pastDrops } from "../assets/data/PastDropsData";
import MerchViewer from "../components/merchViewer/MerchViewer";
import PageHeader from "../components/PageHeader";
import ShopCheckoutNotices from "../components/ShopCheckoutNotices";
import { DISCORD_INVITE_URL } from "../utils/discordInvite";
import { captureReferral } from "../utils/shopReferral";

function PastDrop({ drop, isFirst }) {
    const titleId = `drop-${drop.id}`;

    return (
        <section className="pastDrop" aria-labelledby={titleId}>
            <div className="pastDrop__header">
                <h2 id={titleId}>{drop.name}</h2>
                <p>
                    On sale <time dateTime={drop.opened}>{format(parseISO(drop.opened), "MMMM d")}</time> to{" "}
                    <time dateTime={drop.closed}>{format(parseISO(drop.closed), "MMMM d, yyyy")}</time>
                </p>
            </div>
            <ul className="pastDrop__pieces">
                {drop.products.map((product, index) => (
                    <li className="pastDrop__piece" key={product.sku}>
                        <MerchViewer product={product} hasHint={isFirst && index === 0} />
                        <h3>{product.name}</h3>
                        <p>{product.material}</p>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function ShopPage() {
    // A social post's tracked link (/shop?from=<code>) labels the order this visit leads to.
    useEffect(() => {
        captureReferral(window.location.search);
    }, []);

    return (
        <div className="baseContainer">
            <main className="pastDropsPage">
                <PageHeader
                    title="Past drops"
                    intro="IUGA merch from earlier drops. The shop is closed until the next one."
                />
                <ShopCheckoutNotices />
                {pastDrops.map((drop, index) => (
                    <PastDrop key={drop.id} drop={drop} isFirst={index === 0} />
                ))}
                <section className="pastDropsPage__next" aria-labelledby="next-drop-title">
                    <h2 id="next-drop-title">Hear about the next drop</h2>
                    <p>We announce new drops in the IUGA Discord.</p>
                    <a
                        className="pill-button pill-button--fill"
                        href={DISCORD_INVITE_URL}
                        target="_blank"
                        rel="noreferrer"
                    >
                        <FontAwesomeIcon icon={faDiscord} aria-hidden="true" />
                        Join the IUGA Discord
                    </a>
                </section>
            </main>
        </div>
    );
}

export default ShopPage;
