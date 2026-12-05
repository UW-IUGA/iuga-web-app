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

import { useState, useEffect, useMemo } from "react";
import { shopProducts } from "../assets/data/ShopData";
import { useAuthContext } from "../context/AuthContext";
import { useShopCart } from "../context/ShopCartContext";
import { QuantityInput } from "../components/ShopCart";
import { isSkuAtLimit, limitForSku } from "../utils/shopCart";
import { formatCents, formatDate } from "../utils/shopFormat";
import { captureReferral } from "../utils/shopReferral";

function ShopHeroCarousel() {
    const [{ currentIndex, outgoingIndex }, setSlide] = useState({ currentIndex: 0, outgoingIndex: null });

    useEffect(() => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

        const interval = window.setInterval(() => {
            setSlide(({ currentIndex }) => ({
                outgoingIndex: currentIndex,
                currentIndex: (currentIndex + 1) % shopProducts.length,
            }));
        }, 5000);
        return () => window.clearInterval(interval);
    }, []);

    // The mockups are drawn on white, so the frame keeps the light palette in the dark theme too.
    return (
        <div className="shopPage__heroVisual" data-theme="light">
            {outgoingIndex !== null && (
                <div className="shopPage__heroSlide shopPage__heroSlide--outgoing" aria-hidden="true">
                    <img src={shopProducts[outgoingIndex].image} alt="" decoding="async" />
                    <span className="shopPage__heroCaption">{shopProducts[outgoingIndex].name}</span>
                </div>
            )}
            <div key={currentIndex} className={`shopPage__heroSlide${outgoingIndex !== null ? " shopPage__heroSlide--incoming" : ""}`}
                onAnimationEnd={() => setSlide(slide => ({ ...slide, outgoingIndex: null }))}>
                <img src={shopProducts[currentIndex].image} alt={`${shopProducts[currentIndex].name} product mockup`} decoding="async" />
                <span className="shopPage__heroCaption">{shopProducts[currentIndex].name}</span>
            </div>
        </div>
    );
}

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
    // A social post's tracked link (/shop?from=<code>) labels the order this visit leads to.
    useEffect(() => {
        captureReferral(window.location.search);
    }, []);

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

    const [selectedSizes, setSelectedSizes] = useState({});
    const [awaitingSizeSku, setAwaitingSizeSku] = useState(null);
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

    const handleAddToCart = (item, size) => {
        if (!size) {
            setAwaitingSizeSku(item.sku);
            return;
        }
        addItem(item, size);
    };

    return (
        <>
            <div className="baseContainer">
                <main className="shopPage">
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
                        <ShopHeroCarousel />
                    </div>
                    <div className="shopPage__heroBottom" aria-hidden="true">Informatics Undergraduate Association</div>
                </section>

                {/* Below the hero: a notice that appears after the catalog request fails must not push the hero down. */}
                {catalogUnavailable && (
                    <div className="shopPage__catalogNotice">
                        <p role="status">Ordering is unavailable right now. Products are shown as a preview.</p>
                        <button
                            type="button"
                            className="shopPage__reload"
                            onClick={() => retryCatalog()}
                        >
                            Reload
                        </button>
                    </div>
                )}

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

                {(catalog || catalogUnavailable) && (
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
                                if (salesClosed) {
                                    return <ShopCard key={item.sku} name={item.name} image={product?.image} material={product?.material} />;
                                }
                                const formattedPrice = formatCents(item.unitPriceCents);
                                // The catalog crosses the network, so one item missing its
                                // sizes must not blank the whole storefront.
                                const sizes = Array.isArray(item.sizes) ? item.sizes : [];
                                const oneSize = sizes.length === 1 && sizes[0] === "One Size";
                                const selectedSize = oneSize ? "One Size" : selectedSizes[item.sku] || cart.find((line) => line.sku === item.sku)?.size;
                                const selectedQuantity = selectedSize ? getSizeQuantity(item.sku, selectedSize) : 0;
                                // The limit counts units across sizes, so one size in the bag can block the others too.
                                const atLimit = isSkuAtLimit(cart, item.sku, limitForSku(catalog, item.sku));

                                return (
                                    <ShopCard
                                        key={item.sku}
                                        name={item.name}
                                        image={product?.image}
                                        material={product?.material}
                                        price={formattedPrice}
                                    >
                                        {!oneSize && (
                                            <div className="shopCard__controlGroup">
                                                <span className="shopCard__label" id={`sizes-${item.sku}`}>Choose size</span>
                                                <div className="shopCard__sizeOptions" role="group" aria-labelledby={`sizes-${item.sku}`}>
                                                    {sizes.map((size) => {
                                                        const quantity = getSizeQuantity(item.sku, size);
                                                        return (
                                                            <button
                                                                key={size}
                                                                type="button"
                                                                className={`shopCard__sizePill ${selectedSize === size ? "is-selected" : ""} ${quantity ? "is-in-cart" : ""}`}
                                                                aria-pressed={selectedSize === size}
                                                                aria-label={`${size}${quantity ? `, ${quantity} in cart` : ""}`}
                                                                onClick={() => {
                                                                    setSelectedSizes((previous) => ({ ...previous, [item.sku]: size }));
                                                                    setAwaitingSizeSku(null);
                                                                }}
                                                            >
                                                                {size}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                        {awaitingSizeSku === item.sku && (
                                            <p className="shopCard__sizePrompt" role="alert">Choose a size before adding to cart.</p>
                                        )}
                                        {selectedQuantity > 0 ? (
                                            <div className="shopCard__cartPill">
                                                <QuantityInput
                                                    label={`${item.name}${oneSize ? "" : ` ${selectedSize}`}`}
                                                    quantity={selectedQuantity}
                                                    removeAtOne
                                                    canIncrease={!atLimit}
                                                    onDecrease={() => setItemQuantity(item.sku, selectedSize, selectedQuantity - 1)}
                                                    onIncrease={() => setItemQuantity(item.sku, selectedSize, selectedQuantity + 1)}
                                                    onQuantityChange={(value) => setItemQuantity(item.sku, selectedSize, value)}
                                                />
                                            </div>
                                        ) : (
                                            <button type="button" className="shopCard__addToCart" disabled={atLimit} onClick={() => handleAddToCart(item, selectedSize)}>
                                                Add to cart
                                            </button>
                                        )}
                                    </ShopCard>
                                );
                            })}

                            {catalogUnavailable && shopProducts.map((product) => (
                                <ShopCard
                                    key={product.sku}
                                    name={product.name}
                                    image={product.image}
                                    material={product.material}
                                    price="Price unavailable"
                                >
                                    <button type="button" className="shopCard__addToCart" disabled>
                                        Add to cart
                                    </button>
                                </ShopCard>
                            ))}
                        </div>
                    </section>
                )}
                </main>
            </div>
        </>
    );
}

export default ShopPage;
