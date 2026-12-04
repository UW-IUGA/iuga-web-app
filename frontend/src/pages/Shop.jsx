/*
 * Purpose: Public merchandise storefront. Renders the catalog grid and hero from the
 *          site-wide shop cart; cart state, drawer, and checkout live in ShopCartContext
 *          so the cart is available on every page. Without a catalog, the static products
 *          render as a read-only preview.
 * Authentication/Authorization Requirements: Browsing the catalog and building a cart are public.
 *          Checkout requires an authenticated session via useAuthContext().signIn() before dispatching to Stripe.
 * Expected Request Information: Catalog and cart state from useShopCart().
 * Expected Response Information: Hero, collection grid, and Stripe return banners.
 */

import { useEffect, useMemo } from "react";
import { shopProducts } from "../assets/data/ShopData";
import { useAuthContext } from "../context/AuthContext";
import { useShopCart } from "../context/ShopCartContext";
import { QuantityInput } from "../components/ShopCart";
import { isSkuAtLimit, limitForSku } from "../utils/shopCart";
import { formatCents, formatDate } from "../utils/shopFormat";

// Shared card markup for the live catalog and the read-only preview. Callers pass the
// price text and the controls that sit under the material.
function ShopCard({ name, image, material, price, children }) {
    return (
        <article className="shopCard">
            {image && (
                <div className="shopCard__imageWrap">
                    <img
                        src={image}
                        alt={`${name} product mockup`}
                        loading="lazy"
                        decoding="async"
                    />
                </div>
            )}
            <div className="shopCard__details">
                <div className="shopCard__info">
                    <h3>{name}</h3>
                    {price && <p className="shopCard__price">{price}</p>}
                </div>

                <div className="shopCard__controls">
                    {material && (
                        <div className="shopCard__controlGroup">
                            <span className="shopCard__label">Material</span>
                            <p className="shopCard__material">{material}</p>
                        </div>
                    )}
                    {children}
                </div>
            </div>
        </article>
    );
}

function ShopPage() {
    const auth = useAuthContext();
    const isAuthenticated = auth?.isAuthenticated || false;
    const {
        cart,
        catalog,
        catalogLoading: loading,
        catalogError: error,
        retryCatalog,
        ensureCatalog,
        addItem,
        setItemQuantity,
        checkoutParam,
        checkoutSessionId,
        returnStatus,
        reconcileNotice,
    } = useShopCart();

    const catalogUnavailable = Boolean(error) && !catalog;
    const salesClosed = catalog?.saleState === "closed";

    const productBySku = useMemo(() => {
        const map = new Map();
        for (const product of shopProducts) {
            if (product.sku) {
                map.set(product.sku, product);
            }
        }
        return map;
    }, []);

    useEffect(() => {
        ensureCatalog();
    }, [ensureCatalog]);

    const getSizeQuantity = (sku, size) =>
        cart.find((line) => line.sku === sku && line.size === size)?.quantity || 0;

    return (
        <>
            <div className="baseContainer">
                <main className="shopPage">
                {catalogUnavailable && (
                    <div className="shopPage__catalogNotice">
                        <p role="status">Ordering is unavailable right now.</p>
                        <button
                            type="button"
                            className="shopPage__reload"
                            onClick={() => retryCatalog()}
                        >
                            Reload
                        </button>
                    </div>
                )}
                <section className="shopPage__hero" aria-labelledby="shop-title">
                    <div className="shopPage__heroTop">
                        <span>Informatics Merch</span>
                        <span>Fall collection</span>
                    </div>
                    <div className="shopPage__heroContent">
                        <div className="shopPage__heroIntro">
                            <h1 id="shop-title">
                                {salesClosed ? "Orders are now closed" : (
                                    <>
                                        <span>The</span>{" "}
                                        <span>Informatics</span>{" "}
                                        <span>Fall</span>{" "}
                                        <span>Collection.</span>
                                    </>
                                )}
                            </h1>
                            {salesClosed ? (
                                <div className="shopPage__closedHelp">
                                    <p>Thanks for shopping the Fall Collection.</p>
                                    <p>Questions about your order? Email <a href="mailto:iuga@uw.edu">iuga@uw.edu</a>.</p>
                                </div>
                            ) : (
                                <div className="shopPage__saleInfo" role="status">
                                    {catalog?.saleState === "scheduled" && (
                                        <span>Orders open <strong>{formatDate(catalog.opensAt)}</strong></span>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="shopPage__heroBottom" aria-hidden="true">Informatics Undergraduate Association</div>
                </section>

                {checkoutParam === "complete" && returnStatus !== "paid" && (
                    <div className="shopPage__banner shopPage__banner--complete" role="status">
                        {returnStatus === "paid-cart-missing" && <p>Payment confirmed, but we could not match your cart to this checkout. Please review it before buying again or contact the IUGA officers.</p>}
                        {returnStatus === "unconfirmed" && <p>We could not confirm payment yet. Your cart is still here. Please check your payment or contact the IUGA officers before trying again.</p>}
                        {returnStatus === "checking" && <p>{!checkoutSessionId ? "We could not identify this checkout. Check your payment before trying again or contact the IUGA officers." : isAuthenticated ? "Checking your payment..." : "Sign in to confirm your payment before checking out again."}</p>}
                    </div>
                )}

                {checkoutParam === "canceled" && (
                    <div className="shopPage__banner shopPage__banner--canceled" role="status">
                        <p>
                            Checkout canceled. Your items are still in your cart.
                        </p>
                    </div>
                )}

                {reconcileNotice && (
                    <div className="shopPage__banner shopPage__banner--warning" role="status">
                        <p>{reconcileNotice}</p>
                    </div>
                )}

                {loading && !catalog && (
                    <div className="shopPage__loading" role="status">
                        <p>Loading merchandise catalog...</p>
                    </div>
                )}

                {catalog && (
                    <section className="shopPage__collection" aria-labelledby="collection-title">
                        <div className="shopPage__collectionHeader">
                            <h2 id="collection-title">The Fall Collection</h2>
                            {catalog && (
                                <div className="shopPage__collectionCount">
                                    <p>{catalog.items.length} {catalog.items.length === 1 ? "item" : "items"}</p>
                                </div>
                            )}
                        </div>

                        <div className="shopPage__grid">
                            {catalog && catalog.items.map((item) => {
                                const product = productBySku.get(item.sku);
                                if (salesClosed || item.sizes?.length !== 1 || item.sizes[0] !== "One Size") {
                                    return <ShopCard key={item.sku} name={item.name} image={product?.image} material={product?.material} />;
                                }
                                const formattedPrice = formatCents(item.unitPriceCents);
                                const selectedSize = "One Size";
                                const selectedQuantity = getSizeQuantity(item.sku, selectedSize);
                                const atLimit = isSkuAtLimit(cart, item.sku, limitForSku(catalog, item.sku));

                                return (
                                    <ShopCard
                                        key={item.sku}
                                        name={item.name}
                                        image={product?.image}
                                        material={product?.material}
                                        price={formattedPrice}
                                    >
                                        {selectedQuantity > 0 ? (
                                            <div className="shopCard__cartPill">
                                                <QuantityInput
                                                    label={item.name}
                                                    quantity={selectedQuantity}
                                                    removeAtOne
                                                    canIncrease={!atLimit}
                                                    onDecrease={() => setItemQuantity(item.sku, selectedSize, selectedQuantity - 1)}
                                                    onIncrease={() => setItemQuantity(item.sku, selectedSize, selectedQuantity + 1)}
                                                    onQuantityChange={(value) => setItemQuantity(item.sku, selectedSize, value)}
                                                />
                                            </div>
                                        ) : (
                                            <button type="button" className="shopCard__addToCart" disabled={atLimit} onClick={() => addItem(item, selectedSize)}>
                                                Add to cart
                                            </button>
                                        )}
                                    </ShopCard>
                                );
                            })}

                        </div>
                    </section>
                )}
                </main>
            </div>
        </>
    );
}

export default ShopPage;
