import { useEffect, useRef } from "react";
import { finalsCareBags } from "../assets/data/ShopData";
import { QuantityInput } from "../components/ShopCart";
import { useAuthContext } from "../context/AuthContext";
import { useShopCart } from "../context/ShopCartContext";
import { isSkuAtLimit, limitForSku } from "../utils/shopCart";
import { formatCents, formatDateTime } from "../utils/shopFormat";
import { captureReferral } from "../utils/shopReferral";
import { analyticsEnabled, trackProductView } from "../utils/siteAnalytics";

const FINAL_BAG_SIZE = "One Size";
const showPreviewPrices = import.meta.env.MODE === "development";

function ShopCard({
  product,
  item,
  checkoutOpen,
  cart,
  addItem,
  setItemQuantity,
  openCart,
}) {
  const quantity =
    cart.find(
      (line) => line.sku === product.sku && line.size === FINAL_BAG_SIZE,
    )?.quantity ?? 0;
  const canBuy = checkoutOpen && item?.sizes?.includes(FINAL_BAG_SIZE);
  const atLimit =
    item &&
    isSkuAtLimit(
      cart,
      product.sku,
      limitForSku({ items: [item] }, product.sku),
    );
  const price =
    item?.unitPriceCents ??
    (showPreviewPrices ? product.previewPriceCents : null);

  const cardRef = useRef(null);
  const viewCartRef = useRef(null);

  useEffect(() => {
    if (!analyticsEnabled() || typeof IntersectionObserver === "undefined")
      return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && trackProductView(product.sku))
        observer.disconnect();
    });
    observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [product.sku]);
  const shouldFocusCartLink = useRef(false);

  useEffect(() => {
    if (quantity && shouldFocusCartLink.current) {
      viewCartRef.current?.focus({ preventScroll: true });
      shouldFocusCartLink.current = false;
    }
  }, [quantity]);

  return (
    <article ref={cardRef} className="shopCard">
      <div className="shopCard__imageWrap">
        <img src={product.image} alt="" decoding="async" />
      </div>
      <div className="shopCard__details">
        <div className="shopCard__info">
          <h3>{product.name}</h3>
          {price !== null && (
            <p className="shopCard__price">{formatCents(price)}</p>
          )}
          <p>{product.contents}</p>
        </div>
        {canBuy && (
          <div className="shopCard__controls">
            <div className="shopCard__cartFeedback">
              <span role="status" aria-atomic="true">
                {quantity > 0 ? `${quantity} in your cart` : ""}
              </span>
              {quantity > 0 && (
                <button type="button" onClick={openCart} ref={viewCartRef}>
                  View cart
                </button>
              )}
            </div>
            {quantity ? (
              <div className="shopCard__cartPill">
                <QuantityInput
                  label={product.name}
                  quantity={quantity}
                  removeAtOne
                  canIncrease={!atLimit}
                  onDecrease={() =>
                    setItemQuantity(product.sku, FINAL_BAG_SIZE, quantity - 1)
                  }
                  onIncrease={() =>
                    setItemQuantity(product.sku, FINAL_BAG_SIZE, quantity + 1)
                  }
                  onQuantityChange={(value) =>
                    setItemQuantity(product.sku, FINAL_BAG_SIZE, value)
                  }
                />
              </div>
            ) : (
              <button
                type="button"
                className="shopCard__addToCart"
                disabled={atLimit}
                onClick={(event) => {
                  shouldFocusCartLink.current = event.detail === 0;
                  addItem(item, FINAL_BAG_SIZE);
                }}
              >
                Add to cart
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function ShopPage() {
  // A social post's tracked link (/shop?from=<code>) labels the order this visit leads to.
  useEffect(() => {
    captureReferral(window.location.search);
  }, []);

  const { isAuthenticated } = useAuthContext() ?? {};
  const {
    cart,
    catalog,
    catalogLoading,
    catalogError,
    retryCatalog,
    ensureCatalog,
    addItem,
    openCart,
    setItemQuantity,
    checkoutParam,
    checkoutSessionId,
    returnStatus,
    reconcileNotice,
  } = useShopCart();

  const fundraiser =
    catalog?.catalogId === "finals-care-bags-2026" ? catalog : null;
  const loading = catalogLoading && !fundraiser;
  const unavailable =
    !fundraiser && !loading && Boolean(catalogError || catalog);
  const checkoutOpen = fundraiser?.saleState === "open";

  useEffect(() => {
    ensureCatalog();
  }, [ensureCatalog]);

  return (
    <div className="baseContainer">
      <main className="shopPage shopPage--fundraiser">
        <section className="shopPage__hero" aria-labelledby="shop-title">
          <div className="shopPage__heroTop">
            <span>IUGA Fundraiser</span>
          </div>
          <div className="shopPage__heroIntro">
            <h1 id="shop-title">Finals Care Bags</h1>
            <p>
              Stock up on study snacks and support the Informatics Undergraduate
              Association.
            </p>
          </div>
        </section>

        {checkoutParam === "complete" && returnStatus !== "paid" && (
          <div
            className="shopPage__banner shopPage__banner--complete"
            role="status"
          >
            {returnStatus === "paid-cart-missing" && (
              <p>
                Payment confirmed, but we could not match your cart to this
                checkout. Review it before buying again or contact the IUGA
                officers.
              </p>
            )}
            {returnStatus === "unconfirmed" && (
              <p>
                We could not confirm payment yet. Your cart is still here. Check
                your payment or contact the IUGA officers before trying again.
              </p>
            )}
            {returnStatus === "checking" && (
              <p>
                {!checkoutSessionId
                  ? "We could not identify this checkout. Check your payment before trying again or contact the IUGA officers."
                  : isAuthenticated
                    ? "Checking your payment..."
                    : "Sign in to confirm your payment before checking out again."}
              </p>
            )}
          </div>
        )}

        {checkoutParam === "canceled" && (
          <div
            className="shopPage__banner shopPage__banner--canceled"
            role="status"
          >
            <p>Checkout canceled. Your items are still in your cart.</p>
          </div>
        )}

        {reconcileNotice && (
          <div
            className="shopPage__banner shopPage__banner--warning"
            role="status"
          >
            <p>{reconcileNotice}</p>
          </div>
        )}

        <section
          className="shopPage__collection"
          aria-labelledby="collection-title"
        >
          <div className="shopPage__collectionHeader">
            <h2 id="collection-title">Choose your bag</h2>
          </div>

          {loading && (
            <div className="shopPage__catalogNotice" role="status">
              <p>Checking if orders are open…</p>
            </div>
          )}
          {unavailable && (
            <div className="shopPage__catalogNotice">
              <p role="status">Ordering is unavailable right now.</p>
              <button
                type="button"
                className="shopPage__reload"
                onClick={retryCatalog}
              >
                Reload
              </button>
            </div>
          )}
          {fundraiser?.saleState === "scheduled" && (
            <div className="shopPage__catalogNotice" role="status">
              <p>Orders open {formatDateTime(fundraiser.opensAt)} PT.</p>
            </div>
          )}
          {fundraiser?.saleState === "closed" && (
            <div className="shopPage__catalogNotice" role="status">
              <p>
                Orders are closed. Questions? Email{" "}
                <a href="mailto:iuga@uw.edu">iuga@uw.edu</a>.
              </p>
            </div>
          )}
          {checkoutOpen && (
            <div className="shopPage__catalogNotice">
              <p>
                Campus pickup. Sign in with your UW account at checkout.
                {fundraiser.closesAt &&
                  ` Order by ${formatDateTime(fundraiser.closesAt)} PT.`}
              </p>
            </div>
          )}

          <div className="shopPage__grid">
            {finalsCareBags.map((product) => (
              <ShopCard
                key={product.sku}
                product={product}
                item={fundraiser?.items?.find(({ sku }) => sku === product.sku)}
                checkoutOpen={checkoutOpen}
                cart={cart}
                addItem={addItem}
                openCart={openCart}
                setItemQuantity={setItemQuantity}
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default ShopPage;
