/*
Purpose: Venmo checkout page for one held cart. Shows the IUGA Venmo handle, each line, the exact total,
         a countdown, and the pickup schedule officers set. The student enters a Venmo username, then confirms
         or cancels. A confirmed order shows a confirmation with its status, next steps, and pickup details,
         and this page shows it again when the student comes back to the same link.
Authentication/Authorization Requirements: Logged in. The hold must belong to the signed-in student.
Expected Request Information: URL parameter holdId. Calls GET, PATCH, and DELETE /api/v1/shop/holds/:holdId
  and POST /api/v1/shop/holds/:holdId/confirm, which also carries the tracked link the student arrived by
  and their optional answer to how they heard about the sale. Reads GET /api/v1/shop/pickup for pickup details.
Expected Response Information: Hold details, the pending purchase, or a clear notice for expired,
  missing, closed, or failed holds.
*/

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import { useShopCart } from "../context/ShopCartContext";
import { formatCents } from "../utils/shopFormat";
import { HEARD_FROM_CHOICES, readReferral } from "../utils/shopReferral";
import venmoQrCode from "../assets/shop/venmo-qr.webp";
import EmailContactDialog from "../components/EmailContactDialog";
import ShopPickupDetails from "../components/ShopPickupDetails";
import { PICKUP_API } from "../utils/shopPickup";

const VENMO_HANDLE = "IUGA-UW";
const IUGA_CONTACT_EMAIL = "iuga@uw.edu";
const USERNAME_PATTERN = /^[A-Za-z0-9._-]{1,30}$/;
const PHONE_NUMBER_PATTERN = /^\+?\d{7,15}$/;
const GENERIC_FAILURE = "Something went wrong. Please try again.";
const RETURN_TO_SHOP_SECONDS = 5;

function formatCountdown(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function normalizeUsername(value) {
    return value.trim().replace(/^@/, "").toLowerCase();
}

function normalizePhone(value) {
    return value.replace(/[\s().-]/g, "");
}

/**
 * @behavior Returns the reason a Venmo username field cannot be used yet, or null when it is valid.
 */
function usernameProblem(value) {
    if (value.trim() === "") return "Enter your Venmo username.";
    return USERNAME_PATTERN.test(normalizeUsername(value)) ? null : "Use 1 to 30 letters, numbers, periods, hyphens, or underscores.";
}

/**
 * @behavior Returns the reason a phone field cannot be used yet, or null when it is a US or international number.
 */
function phoneProblem(value) {
    if (value.trim() === "") return "Enter your phone number.";
    return PHONE_NUMBER_PATTERN.test(normalizePhone(value)) ? null : "Use 7 to 15 digits. Add your country code if it isn’t a US number.";
}

/**
 * @behavior Prefills the email for a student who wants a different Venmo username than the one saved
 *           by their earlier purchase. Only IUGA can change it.
 */
function usernameChangeEmailDraft(savedUsername, requestedUsername) {
    return {
        recipient: IUGA_CONTACT_EMAIL,
        subject: "Change the Venmo username on my account",
        body: [
            "Hi IUGA,",
            "",
            "I'd like to change the Venmo username on my account.",
            "",
            `Current Venmo username: ${savedUsername}`,
            `New Venmo username: ${requestedUsername}`,
            "",
            "Thanks,",
            "[Your name]",
        ].join("\n"),
    };
}

/**
 * @behavior Prefills the email for a student whose hold expired after they paid on Venmo but before they
 *           confirmed. IUGA verifies those payments by hand.
 */
function paymentEmailDraft(hold) {
    const items = hold.lines.map((line) => `- ${line.quantity} × ${line.name}, size ${line.size}`).join("\n");
    return {
        recipient: IUGA_CONTACT_EMAIL,
        subject: "I paid on Venmo but my checkout timed out",
        body: [
            "Hi IUGA,",
            "",
            "My checkout hold expired before I could confirm it in the app, but I already paid on Venmo.",
            "",
            `Hold ID: ${hold.id}`,
            `Total: ${formatCents(hold.totalCents)}`,
            "Items:",
            items,
            "",
            "Venmo username: [your Venmo username]",
            "Date I paid: [date]",
            "",
            "Thanks,",
            "[Your name]",
        ].join("\n"),
    };
}

/**
 * @behavior The pickup schedule for checkout, or null while it loads or when it can't be read, so a failed
 *           read hides the card instead of claiming no days are set.
 */
function usePickupSchedule() {
    const [pickup, setPickup] = useState(null);
    useEffect(() => {
        let active = true;
        Promise.resolve()
            .then(() => fetch(PICKUP_API))
            .then(async (response) => {
                if (!response?.ok) return;
                const body = await response.json();
                if (active && body?.pickup) setPickup(body.pickup);
            })
            .catch(() => {});
        return () => {
            active = false;
        };
    }, []);
    return pickup;
}

// Officers see orders by the last four characters of their id, so the buyer sees the same reference.
function orderReference(id) {
    return `…${String(id).slice(-4)}`;
}

function OrderLines({ lines, onRemove, disabled }) {
    return (
        <ul className="shopCheckout__lines">
            {lines.map((line) => (
                <li key={`${line.sku}:${line.size}`} className="shopCheckout__line">
                    <span className="shopCheckout__lineQty" aria-hidden="true">{line.quantity}</span>
                    <span className="shopCheckout__lineName">{line.quantity} × {line.name}, size {line.size}</span>
                    <span className="shopCheckout__linePrice">{formatCents(line.unitPriceCents * line.quantity)}</span>
                    {onRemove && (
                        <button
                            type="button"
                            className="shopCheckout__lineRemove"
                            onClick={() => onRemove(line)}
                            disabled={disabled}
                            aria-label={`Remove ${line.name}, size ${line.size}`}
                        >
                            Remove
                        </button>
                    )}
                </li>
            ))}
        </ul>
    );
}

const PROGRESS_STEPS = ["Order received", "Payment checked", "Picked up"];

/**
 * @behavior The page a student sees once their order goes through, and again when they reopen the link.
 *           Payment is checked by hand, so it says the order is received, not paid.
 */
function OrderConfirmation({ hold, purchase, pickup }) {
    const headingRef = useRef(null);
    useEffect(() => {
        window.scrollTo({ top: 0 });
        headingRef.current?.focus();
    }, []);
    const totalCents = purchase?.totalCents ?? hold.totalCents;

    return (
        <main className="shopConfirm baseContainer">
            <header className="shopConfirm__header">
                <svg className="shopConfirm__check" viewBox="0 0 52 52" aria-hidden="true">
                    <circle className="shopConfirm__checkRing" cx="26" cy="26" r="24" />
                    <path className="shopConfirm__checkMark" d="M15 27l7.5 7.5L37 19" />
                </svg>
                <p className="shopConfirm__kicker">{purchase ? `Order ${orderReference(purchase.id)}` : "Your order"}</p>
                <h1 ref={headingRef} tabIndex={-1}>Order received</h1>
                <p className="shopConfirm__lede">
                    {purchase
                        ? "Thanks for supporting IUGA. Your order went through and your items are set aside for you."
                        : "This order is confirmed. Its payment is pending review."}
                </p>
            </header>

            <ol className="shopConfirm__progress" aria-label="Order status">
                {PROGRESS_STEPS.map((step, index) => {
                    const state = index === 0 ? "done" : index === 1 ? "current" : "upcoming";
                    return (
                        <li key={step} className="shopConfirm__step" data-state={state}>
                            <span className="shopConfirm__stepDot" aria-hidden="true" />
                            <span>{step}</span>
                            <span className="sr-only">
                                {state === "done" ? " (done)" : state === "current" ? " (next)" : ""}
                            </span>
                        </li>
                    );
                })}
            </ol>

            <div className="shopConfirm__grid">
                <section className="shopConfirm__card" aria-labelledby="shopConfirmNextTitle">
                    <h2 id="shopConfirmNextTitle">What happens next</h2>
                    <ol className="shopConfirm__next">
                        <li>
                            <strong>Send your payment</strong>
                            <span>
                                If you haven’t sent <strong>{formatCents(totalCents)}</strong> to{" "}
                                <strong>@{VENMO_HANDLE}</strong> on Venmo yet, send it now.
                            </span>
                        </li>
                        <li>
                            <strong>We check it</strong>
                            <span>
                                An IUGA officer matches your payment
                                {purchase ? <> to <strong>@{purchase.venmoUsername}</strong></> : null}.
                            </span>
                        </li>
                        <li>
                            <strong>Pick up your order</strong>
                            <span>Come by during pickup hours with your Husky Card.</span>
                        </li>
                    </ol>
                </section>

                {pickup && <ShopPickupDetails pickup={pickup} title="Pickup" />}

                <section className="shopConfirm__card" aria-labelledby="shopConfirmSummaryTitle">
                    <h2 id="shopConfirmSummaryTitle">Order summary</h2>
                    <OrderLines lines={hold.lines} />
                    <p className="shopCheckout__total">
                        <span>Total</span>
                        <strong>{formatCents(totalCents)}</strong>
                    </p>
                </section>
            </div>

            <div className="shopConfirm__actions">
                <Link className="shopCheckout__button" to="/shop">Back to the shop</Link>
                <p>Screenshot this page or keep its link to find your order again.</p>
            </div>
        </main>
    );
}

async function readJson(response) {
    return response.json().catch(() => null);
}

export default function ShopCheckoutPage() {
    const { holdId } = useParams();
    const navigate = useNavigate();
    const { signIn, authLoading, isAuthenticated } = useAuthContext();
    const { clearCart, removeItem } = useShopCart();

    const [loadState, setLoadState] = useState("loading");
    const [loadMessage, setLoadMessage] = useState(null);
    const [hold, setHold] = useState(null);
    const [purchase, setPurchase] = useState(null);
    const [venmoUsername, setVenmoUsername] = useState("");
    // The username saved by an earlier purchase. Checkout must use the same one.
    const [savedVenmoUsername, setSavedVenmoUsername] = useState(null);
    const [phoneNumber, setPhoneNumber] = useState("");
    const [heardFrom, setHeardFrom] = useState("");
    // A field shows its reason once the student has left it, so the first render is not all red.
    const [touched, setTouched] = useState({ username: false, phone: false });
    const [notice, setNotice] = useState(null);
    const [isBusy, setIsBusy] = useState(false);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const pickup = usePickupSchedule();

    const loadHold = useCallback(async () => {
        setLoadState("loading");
        try {
            const response = await fetch(`/api/v1/shop/holds/${encodeURIComponent(holdId)}`);
            if (response.status === 401) {
                setLoadState("signin");
                return;
            }
            if (response.status === 404) {
                setLoadState("missing");
                return;
            }
            if (response.status === 503) {
                const body = await readJson(response);
                setLoadMessage(body?.message ?? null);
                setLoadState("closed");
                return;
            }
            if (!response.ok) {
                setLoadState("error");
                return;
            }
            const data = await response.json();
            setHold(data.hold);
            const savedUsername = data.savedVenmoUsername ?? null;
            setSavedVenmoUsername(savedUsername);
            if (savedUsername) {
                setVenmoUsername((current) => (current === "" ? savedUsername : current));
            }
            setLoadState("ready");
        } catch {
            setLoadState("error");
        }
    }, [holdId]);

    // Wait for sign-in to be restored before loading, and load again when it changes.
    useEffect(() => {
        if (authLoading) return;
        loadHold();
    }, [loadHold, authLoading, isAuthenticated]);

    useEffect(() => {
        if (!hold || hold.status !== "active") return undefined;
        const timer = setInterval(() => setNowMs(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [hold]);

    // A cancelled checkout has nothing left to do, so the student goes back to the shop after a short countdown.
    const isCancelled = hold !== null && hold.status === "cancelled";
    const [returnInSeconds, setReturnInSeconds] = useState(RETURN_TO_SHOP_SECONDS);
    useEffect(() => {
        if (!isCancelled) return undefined;
        if (returnInSeconds <= 0) {
            navigate("/shop");
            return undefined;
        }
        const timer = setTimeout(() => setReturnInSeconds((seconds) => seconds - 1), 1000);
        return () => clearTimeout(timer);
    }, [isCancelled, returnInSeconds, navigate]);

    const remainingMs = hold ? new Date(hold.expiresAt).getTime() - nowMs : 0;
    const isExpired = hold !== null && (hold.status === "expired" || (hold.status === "active" && remainingMs <= 0));
    const isOpen = hold !== null && hold.status === "active" && !isExpired && !purchase;

    const usernameError = touched.username ? usernameProblem(venmoUsername) : null;
    const phoneError = touched.phone ? phoneProblem(phoneNumber) : null;
    const usernameMismatch =
        savedVenmoUsername !== null &&
        usernameProblem(venmoUsername) === null &&
        normalizeUsername(venmoUsername) !== savedVenmoUsername;
    // Confirm stays disabled until both required fields are valid and the username matches the saved one.
    const canConfirm = usernameProblem(venmoUsername) === null && phoneProblem(phoneNumber) === null && !usernameMismatch;

    async function handleConfirm(event) {
        event.preventDefault();
        if (!canConfirm || isBusy) {
            return;
        }
        setNotice(null);
        setIsBusy(true);
        try {
            const response = await fetch(`/api/v1/shop/holds/${encodeURIComponent(holdId)}/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    venmoUsername: normalizeUsername(venmoUsername),
                    phoneNumber: normalizePhone(phoneNumber),
                    ...(readReferral() && { referral: readReferral() }),
                    ...(heardFrom && { heardFrom }),
                }),
            });
            const body = await readJson(response);
            if (response.ok && body?.purchase) {
                setPurchase(body.purchase);
                clearCart();
                return;
            }
            setNotice(body?.message ?? GENERIC_FAILURE);
            if (response.status === 409) {
                await loadHold();
            }
        } catch {
            setNotice(GENERIC_FAILURE);
        } finally {
            setIsBusy(false);
        }
    }

    async function handleCancel() {
        setNotice(null);
        setIsBusy(true);
        try {
            const response = await fetch(`/api/v1/shop/holds/${encodeURIComponent(holdId)}`, { method: "DELETE" });
            if (response.ok) {
                navigate("/shop");
                return;
            }
            const body = await readJson(response);
            setNotice(body?.message ?? GENERIC_FAILURE);
        } catch {
            setNotice(GENERIC_FAILURE);
        } finally {
            setIsBusy(false);
        }
    }

    async function handleRemoveLine(line) {
        setNotice(null);
        setIsBusy(true);
        try {
            const response = await fetch(`/api/v1/shop/holds/${encodeURIComponent(holdId)}/lines`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sku: line.sku, size: line.size }),
            });
            const body = await readJson(response);
            if (!response.ok) {
                setNotice(body?.message ?? GENERIC_FAILURE);
                return;
            }
            // The student removed this line on purpose, so it also leaves the bag.
            removeItem(line.sku, line.size);
            setHold(body.hold);
            if (body.hold.status === "cancelled") {
                setNotice("That was the last item, so your hold is cancelled. Your cart is empty.");
            }
        } catch {
            setNotice(GENERIC_FAILURE);
        } finally {
            setIsBusy(false);
        }
    }

    if (loadState === "loading") {
        return <main className="shopCheckout baseContainer" role="status">Loading your checkout…</main>;
    }

    if (loadState === "signin") {
        return (
            <main className="shopCheckout shopCheckout--message baseContainer">
                <h1>Sign in to continue</h1>
                <p>Sign in to see your held items and finish your purchase.</p>
                <button type="button" className="shopCheckout__button" onClick={async () => {
                    const user = typeof signIn === "function" ? await signIn() : null;
                    if (user) loadHold();
                }}>
                    Sign in
                </button>
            </main>
        );
    }

    if (loadState === "missing") {
        return (
            <main className="shopCheckout shopCheckout--message baseContainer">
                <h1>We couldn’t find this checkout</h1>
                <p><Link to="/shop">Return to the shop</Link></p>
            </main>
        );
    }

    if (loadState === "closed") {
        return (
            <main className="shopCheckout shopCheckout--message baseContainer">
                <h1>Checkout is unavailable</h1>
                <p>{loadMessage ?? "Online checkout is temporarily unavailable. Your cart has not changed; please check back later."}</p>
                <p><Link to="/shop">Return to the shop</Link></p>
            </main>
        );
    }

    if (loadState === "error") {
        return (
            <main className="shopCheckout shopCheckout--message baseContainer">
                <h1>Checkout could not load</h1>
                <p>{GENERIC_FAILURE}</p>
                <button type="button" className="shopCheckout__button" onClick={loadHold}>Try again</button>
            </main>
        );
    }

    if (purchase || hold.status === "confirmed") {
        return <OrderConfirmation hold={hold} purchase={purchase} pickup={pickup} />;
    }

    const secondsLeft = formatCountdown(remainingMs);

    return (
        <main className="shopCheckout baseContainer">
            <header className="shopCheckout__header">
                <div>
                    <p className="shopCheckout__kicker">Campus pickup</p>
                    <h1>Checkout</h1>
                </div>
                {isOpen && (
                    <p
                        className="shopCheckout__timer"
                        data-urgent={remainingMs <= 60000 ? "true" : undefined}
                    >
                        <span>Time remaining</span>
                        <strong>{secondsLeft}</strong>
                    </p>
                )}
            </header>

            {isExpired && (
                <section className="shopCheckout__notice shopCheckout__expired" role="alert" aria-labelledby="shopCheckoutExpiredTitle">
                    <h2 id="shopCheckoutExpiredTitle">Your checkout timed out</h2>
                    <p>Your hold ended, so these items were released. Your cart is still saved.</p>
                    <Link className="shopCheckout__button" to="/shop">
                        Start again from the shop
                    </Link>
                    <div className="shopCheckout__expiredPaid">
                        <p className="shopCheckout__expiredQuestion">Already paid on Venmo?</p>
                        <p>Email IUGA so we can look into your payment.</p>
                        <EmailContactDialog
                            draft={paymentEmailDraft(hold)}
                            contextLabel="IUGA Shop"
                            title="Email IUGA about your payment"
                            triggerLabel="Email IUGA"
                        />
                    </div>
                </section>
            )}
            {isCancelled && (
                <section className="shopCheckout__notice">
                    <p>This checkout was cancelled. Your items were released.</p>
                    <p>
                        Returning you to the shop in {returnInSeconds} {returnInSeconds === 1 ? "second" : "seconds"}.{" "}
                        <Link to="/shop">Go to the shop now</Link>
                    </p>
                </section>
            )}

            <div className="shopCheckout__layout" data-open={isOpen ? "true" : undefined}>
                <aside className="shopCheckout__summary" aria-label="Order summary">
                    <section className="shopCheckout__card">
                        <h2 className="shopCheckout__cardTitle">Your order</h2>
                        <OrderLines lines={hold.lines} onRemove={isOpen ? handleRemoveLine : null} disabled={isBusy} />
                        <p className="shopCheckout__total">
                            Total due: <strong>{formatCents(hold.totalCents)}</strong>
                        </p>
                    </section>
                    {isOpen && pickup && <ShopPickupDetails pickup={pickup} title="Pickup" />}
                </aside>

                {isOpen && (
                    <div className="shopCheckout__steps">
                        <section className="shopCheckout__card shopCheckout__pay" aria-labelledby="shopCheckoutPayTitle">
                            <p className="shopCheckout__stepNumber" aria-hidden="true">1</p>
                            <h2 id="shopCheckoutPayTitle" className="shopCheckout__cardTitle">Pay with Venmo</h2>
                            <div className="shopCheckout__payBody">
                                <figure className="shopCheckout__qr">
                                    <img
                                        src={venmoQrCode}
                                        alt="Venmo QR code for IUGA UW, @iuga-uw"
                                        width={1079}
                                        height={1236}
                                    />
                                </figure>
                                <div>
                                    <p className="shopCheckout__payTo">
                                        Send <strong>{formatCents(hold.totalCents)}</strong> to <strong>@{VENMO_HANDLE}</strong>
                                    </p>
                                    <ol className="shopCheckout__howTo">
                                        <li>Scan the code with the Venmo app, or search for @{VENMO_HANDLE}.</li>
                                        <li>Send the exact amount shown above.</li>
                                        <li>Add your Venmo username below, then confirm before your hold ends.</li>
                                    </ol>
                                </div>
                            </div>
                        </section>

                        <form className="shopCheckout__card shopCheckout__form" onSubmit={handleConfirm} noValidate aria-labelledby="shopCheckoutDetailsTitle">
                            <p className="shopCheckout__stepNumber" aria-hidden="true">2</p>
                            <div className="shopCheckout__fieldHeader">
                                <h2 id="shopCheckoutDetailsTitle" className="shopCheckout__cardTitle">Confirm your order</h2>
                                <p className="shopCheckout__requiredNote" aria-hidden="true"><span>*</span> Required</p>
                            </div>
                            <div className="shopCheckout__field">
                                <label htmlFor="shopCheckoutVenmo" className="shopCheckout__required">Venmo username</label>
                                <div className="shopCheckout__inputWrap">
                                    <span className="shopCheckout__inputPrefix" aria-hidden="true">@</span>
                                    <input
                                        id="shopCheckoutVenmo"
                                        type="text"
                                        autoComplete="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        value={venmoUsername}
                                        onChange={(event) => setVenmoUsername(event.target.value)}
                                        onBlur={() => setTouched((previous) => ({ ...previous, username: true }))}
                                        required
                                        aria-invalid={usernameError || usernameMismatch ? "true" : undefined}
                                        aria-describedby={usernameError || usernameMismatch ? "shopCheckoutVenmoError" : undefined}
                                        disabled={isBusy}
                                    />
                                </div>
                                {usernameMismatch && (
                                    <>
                                        <p id="shopCheckoutVenmoError" className="shopCheckout__fieldError" role="alert">
                                            <span className="shopCheckout__errorIcon" aria-hidden="true">!</span>
                                            This doesn’t match the Venmo username on your account.
                                        </p>
                                        <div>
                                            <EmailContactDialog
                                                draft={usernameChangeEmailDraft(savedVenmoUsername, normalizeUsername(venmoUsername))}
                                                contextLabel="IUGA Shop"
                                                title="Email IUGA to change your Venmo username"
                                                triggerLabel="Email IUGA"
                                            />
                                        </div>
                                    </>
                                )}
                                {usernameError && (
                                    <p id="shopCheckoutVenmoError" className="shopCheckout__fieldError">
                                        <span className="shopCheckout__errorIcon" aria-hidden="true">!</span>
                                        {usernameError}
                                    </p>
                                )}
                            </div>
                            <div className="shopCheckout__field">
                                <label htmlFor="shopCheckoutPhone" className="shopCheckout__required">Phone number</label>
                                <input
                                    id="shopCheckoutPhone"
                                    type="tel"
                                    inputMode="tel"
                                    autoComplete="tel"
                                    value={phoneNumber}
                                    onChange={(event) => setPhoneNumber(event.target.value)}
                                    onBlur={() => setTouched((previous) => ({ ...previous, phone: true }))}
                                    placeholder="206-555-0123"
                                    required
                                    aria-invalid={phoneError ? "true" : undefined}
                                    aria-describedby={phoneError ? "shopCheckoutPhoneError" : undefined}
                                    disabled={isBusy}
                                />
                                {phoneError && (
                                    <p id="shopCheckoutPhoneError" className="shopCheckout__fieldError">
                                        <span className="shopCheckout__errorIcon" aria-hidden="true">!</span>
                                        {phoneError}
                                    </p>
                                )}
                            </div>
                            <div className="shopCheckout__field">
                                <label htmlFor="shopCheckoutHeardFrom">
                                    How did you hear about this sale? <span className="shopCheckout__optional">(optional)</span>
                                </label>
                                <select
                                    id="shopCheckoutHeardFrom"
                                    value={heardFrom}
                                    onChange={(event) => setHeardFrom(event.target.value)}
                                    disabled={isBusy}
                                >
                                    <option value="">Choose one</option>
                                    {HEARD_FROM_CHOICES.map((choice) => (
                                        <option key={choice.value} value={choice.value}>{choice.label}</option>
                                    ))}
                                </select>
                            </div>
                            {notice && <p role="status" className="shopCheckout__error">{notice}</p>}
                            <div className="shopCheckout__actions">
                                <button
                                    type="submit"
                                    className="shopCheckout__button shopCheckout__button--primary"
                                    disabled={!canConfirm || isBusy}
                                    aria-busy={isBusy ? "true" : undefined}
                                >
                                    Confirm purchase
                                </button>
                                <button
                                    type="button"
                                    className="shopCheckout__button shopCheckout__button--quiet"
                                    onClick={handleCancel}
                                    disabled={isBusy}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>

            {notice && !isOpen && <p role="status" className="shopCheckout__error">{notice}</p>}
        </main>
    );
}
