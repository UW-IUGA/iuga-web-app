import { useEffect } from "react";
import { shopProducts } from "../assets/data/ShopData";
import { useAuthContext } from "../context/AuthContext";
import { useShopCart } from "../context/ShopCartContext";
import { DISCORD_INVITE_URL } from "../utils/discordInvite";
import { captureReferral } from "../utils/shopReferral";

function PastDropCard({ product }) {
  return (
    <article className="shopCard">
      <div className="shopCard__imageWrap">
        <img src={product.image} alt="" decoding="async" />
      </div>
      <div className="shopCard__details">
        <div className="shopCard__info">
          <h3>{product.name}</h3>
          <p>{product.material}</p>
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

  const { isAuthenticated } = useAuthContext() ?? {};
  const {
    checkoutParam,
    checkoutSessionId,
    returnStatus,
    reconcileNotice,
  } = useShopCart();

  return (
    <div className="baseContainer">
      <main className="shopPage shopPage--betweenDrops">
        <section className="shopPage__hero" aria-labelledby="shop-title">
          <div className="shopPage__heroTop">
            <span>IUGA Shop</span>
          </div>
          <div className="shopPage__heroIntro">
            <h1 id="shop-title">Between drops</h1>
            <p role="status">
              The shop is closed for now. Here&apos;s what we released last.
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
            <h2 id="collection-title">Past drops</h2>
          </div>
          <div className="shopPage__grid">
            {shopProducts.map((product) => (
              <PastDropCard key={product.sku} product={product} />
            ))}
          </div>
        </section>

        <p className="shopPage__nextDrop">
          Want to know when the next drop opens?{" "}
          <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer">
            Join the IUGA Discord
          </a>
          .
        </p>
      </main>
    </div>
  );
}

export default ShopPage;
