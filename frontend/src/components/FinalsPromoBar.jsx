/*
 * Purpose: A one-line bar under the navigation that points students to the limited-time finals care bag sale.
 * Authentication/Authorization Requirements: None; the catalog is public.
 * Expected Request Information: The catalog from ShopCartContext, loaded if it is not cached.
 * Expected Response Information: The bar while the sale is open, or nothing. Hidden on shop and admin pages,
 *          and for the rest of the visit once a student dismisses it.
 */

import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useShopCart } from "../context/ShopCartContext";
import { openFinalsSale, saleEndsText, salePricesText } from "../utils/finalsPromo";

const DISMISS_KEY = "iuga:finalsPromoDismissed";

function readDismissed() {
    try {
        return sessionStorage.getItem(DISMISS_KEY);
    } catch {
        return null;
    }
}

function FinalsPromoBar() {
    const { pathname } = useLocation();
    const { catalog, ensureCatalog } = useShopCart();
    const [dismissed, setDismissed] = useState(readDismissed);
    const onShopOrAdmin = /^\/(shop|admin)(\/|$)/.test(pathname);

    useEffect(() => {
        if (!onShopOrAdmin) ensureCatalog();
    }, [ensureCatalog, onShopOrAdmin]);

    const sale = openFinalsSale(catalog);
    if (!sale || onShopOrAdmin || dismissed === sale.catalogVersion) return null;

    const dismiss = () => {
        try {
            sessionStorage.setItem(DISMISS_KEY, sale.catalogVersion);
        } catch {
            // Private browsing can refuse storage; the bar still hides for this page view.
        }
        setDismissed(sale.catalogVersion);
    };

    return (
        <aside className="finalsPromoBar" aria-label="Limited-time sale">
            <p>
                <span className="finalsPromoBar__tag">Limited time</span>
                <span>Finals Care Bags, {salePricesText(sale)}.</span>
                <span className="finalsPromoBar__ends">{saleEndsText(sale.closesAt)}.</span>
            </p>
            <Link className="finalsPromoBar__link" to="/shop">
                Get yours<span className="finalsPromoBar__arrow" aria-hidden="true">→</span>
            </Link>
            <button type="button" className="finalsPromoBar__dismiss" onClick={dismiss} aria-label="Dismiss sale announcement">
                <span aria-hidden="true">×</span>
            </button>
        </aside>
    );
}

export default FinalsPromoBar;
