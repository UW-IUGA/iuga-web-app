/*
Purpose: Tell a student returning from checkout what happened to their payment and their cart.
*/
import { useAuthContext } from "../context/AuthContext";
import { useShopCart } from "../context/ShopCartContext";

export default function ShopCheckoutNotices() {
    const { isAuthenticated } = useAuthContext() ?? {};
    const { checkoutParam, checkoutSessionId, returnStatus, reconcileNotice } = useShopCart();

    return (
        <>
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
        </>
    );
}
