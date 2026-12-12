/*
 * Purpose: The home page's shop feature. While the finals care bag sale is open it sits right under the
 *          introduction, worded like the campus poster, so the fundraiser is the first thing a visitor can act on.
 * Authentication/Authorization Requirements: None; the catalog and pickup schedule are public.
 * Expected Request Information: The catalog from ShopCartContext, loaded if it is not cached, and
 *          GET /api/v1/shop/pickup for where and when to pick up.
 * Expected Response Information: Both care bags with the server's prices, their contents, the real closing date,
 *          and pickup details when officers have set them. Nothing while the sale is closed.
 */

import { useEffect, useId } from "react";
import { Link } from "react-router-dom";
import { finalsCareBags } from "../assets/data/ShopData";
import { useShopCart } from "../context/ShopCartContext";
import { formatCents } from "../utils/shopFormat";
import { openFinalsSale, saleEndsText } from "../utils/finalsPromo";
import usePickupSchedule from "../hooks/usePickupSchedule";
import { hasPickupSchedule, pickupLines } from "../utils/shopPickup";

function HomeShopPromo() {
    const headingId = useId();
    const { catalog, ensureCatalog } = useShopCart();

    useEffect(() => {
        ensureCatalog();
    }, [ensureCatalog]);

    const sale = openFinalsSale(catalog);
    const schedule = usePickupSchedule({ enabled: Boolean(sale) });
    const pickup = hasPickupSchedule(schedule) ? schedule : null;
    if (!sale) return null;
    const priceOf = (sku) => sale.items?.find((item) => item.sku === sku)?.unitPriceCents;

    return (
        <section className="homeShopPromo" aria-labelledby={headingId}>
            <div className="homeShopPromo__copy">
                <p className="homeShopPromo__kicker">
                    <span className="homeShopPromo__tag">Limited time</span>
                    <span>IUGA fundraiser</span>
                </p>
                <h2 id={headingId} className="homeShopPromo__title">Finals Week Survival Kits</h2>
                <p className="homeShopPromo__lede">
                    Snacks, caffeine, and a few comforts for the last stretch of the quarter. Order online, pick up on campus.
                </p>
                {pickup && (
                    <p className="homeShopPromo__pickup">
                        <span className="homeShopPromo__label">Pickup</span>
                        <span>
                            {pickup.location}
                            {pickup.room && `, ${pickup.room}`}
                            {pickupLines(pickup.slots).map((line) => (
                                <span key={line.days} className="homeShopPromo__when">{line.days} · {line.hours}</span>
                            ))}
                        </span>
                    </p>
                )}
                <div className="homeShopPromo__action">
                    <Link className="homeShopPromo__cta" to="/shop">
                        Shop care bags<span className="homeShopPromo__arrow" aria-hidden="true">→</span>
                    </Link>
                    <p className="homeShopPromo__ends">{saleEndsText(sale.closesAt)} or while supplies last.</p>
                </div>
            </div>
            <ul className="homeShopPromo__bags">
                {finalsCareBags.map((bag) => {
                    const cents = priceOf(bag.sku);
                    return (
                        <li key={bag.sku}>
                            <Link to="/shop" className="homeShopPromo__bag">
                                <img src={bag.image} alt="" loading="lazy" />
                                <span className="homeShopPromo__bagHead">
                                    <span className="homeShopPromo__bagName">{bag.name}</span>
                                    {Number.isFinite(cents) && (
                                        <span className="homeShopPromo__bagPrice">{formatCents(cents)}</span>
                                    )}
                                </span>
                                <span className="homeShopPromo__bagContents">{bag.contents}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

export default HomeShopPromo;
