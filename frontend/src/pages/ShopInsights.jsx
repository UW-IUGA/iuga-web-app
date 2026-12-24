/*
Purpose: Officer Insights page: how one drop sold and whether a social post lined up with its sales. Shows the
         drop's totals, its orders added up since it opened with logged posts marked, what sold by size, each
         post's orders before and after it and through its tracked link, and how buyers heard about the sale.
Authentication/Authorization Requirements: Logged in. The server checks the shop.purchases.review permission
  on every request; without it the page shows no sales.
Expected Request Information: Calls GET /api/v1/shop/insights, with ?drop= after an officer picks one,
  POST /api/v1/shop/insights/posts, and DELETE /api/v1/shop/insights/posts/:id.
Expected Response Information: An admin bar, a drop picker, totals, the sales chart, what sold, a before-and-after
  comparison of the posts, post cards with tracked links to copy, the checkout answers ranked, and notices for
  sign-in, access, loading, and failure states.
*/

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import AdminBar from "../components/AdminBar";
import { Modal, ModalButtons } from "../components/AdminModal";
import DropProducts from "../components/DropProducts";
import DropSalesChart from "../components/DropSalesChart";
import { formatCents } from "../utils/shopFormat";
import { HEARD_FROM_CHOICES } from "../utils/shopReferral";

const API = "/api/v1/shop/insights";
const POST_FORMATS = [
  { value: "reel", label: "Reel" },
  { value: "post", label: "Post" },
  { value: "story", label: "Story" },
  { value: "other", label: "Other" },
];
const FORMAT_LABEL = Object.fromEntries(POST_FORMATS.map(({ value, label }) => [value, label]));
const TIME_ZONE = "America/Los_Angeles";
const DAY_MS = 24 * 60 * 60 * 1000;

const dayLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const postedLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

function plural(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

// "2030-03-01" -> "Mar 1"
function formatDay(key) {
  return dayLabel.format(new Date(`${key}T00:00:00Z`));
}

export function trackedLink(refCode, origin = window.location.origin) {
  return `${origin}/shop?from=${refCode}`;
}

/*
 * @behavior Says in plain words how the orders after a post compare with the same number of days before it.
 *           Small differences read as "about the same", and a window still open is labelled "so far".
 */
export function describeLift({ before, after, windowOpen, windowDays }) {
  const sentence = liftSentence(before, after, windowDays);
  return windowOpen ? `So far, ${sentence[0].toLowerCase()}${sentence.slice(1)}` : sentence;
}

function liftSentence(before, after, windowDays) {
  if (before === 0 && after === 0) return `No orders in the ${windowDays} days before or after.`;
  if (before === 0) return `${plural(after, "order", "orders")} after, none before.`;
  const ratio = after / before;
  if (ratio >= 1.5) {
    const times = ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10;
    return `About ${times}× the ${windowDays} days before.`;
  }
  if (ratio <= 0.67) return `Fewer than the ${windowDays} days before.`;
  return `About the same as the ${windowDays} days before.`;
}

// The value for a datetime-local input: the current minute on this device's clock.
function nowForInput() {
  const now = new Date();
  now.setSeconds(0, 0);
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

async function readError(response, fallback) {
  try {
    const body = await response.json();
    return body?.message || body?.error || fallback;
  } catch {
    return fallback;
  }
}

function CopyLink({ refCode, label }) {
  const [copied, setCopied] = useState(false);
  const inputId = useId();
  const link = trackedLink(refCode);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      document.getElementById(inputId)?.select();
    }
  };
  return (
    <div className="shopInsights__link">
      <label htmlFor={inputId} className="shopInsights__linkLabel">
        {label}
      </label>
      <div className="shopInsights__linkRow">
        <input
          id={inputId}
          className="shopInsights__linkInput"
          readOnly
          value={link}
          onFocus={(event) => event.target.select()}
        />
        <button type="button" className="shopAdmin__button shopAdmin__button--small" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

const CHART_VIEWS = [
  { value: "orders", label: "Orders", title: "Orders per day" },
  { value: "units", label: "Items", title: "Items per day" },
  { value: "hours", label: "By hour", title: "Orders by hour of day" },
];
const DAY_MINUTES = 24 * 60;
const HOUR_TICKS = [0, 6, 12, 18, 24].map((hour) => hour * 60);
// Below this many orders, single hours are mostly empty, so the hour chart groups them in threes.
const FEW_ORDERS = 50;

// 1140 -> "7:00 PM"; 0 and 1440 -> "12 AM".
function formatMinute(minute, { short = false } = {}) {
  const hour24 = Math.floor(minute / 60) % 24;
  const hour = hour24 % 12 || 12;
  const suffix = hour24 < 12 ? "AM" : "PM";
  if (short) return `${hour} ${suffix}`;
  return `${hour}:${String(minute % 60).padStart(2, "0")} ${suffix}`;
}

// Round gridline steps (1, 2, 5, 10, 20…) that reach just past the busiest day.
function countTicks(max) {
  const raw = Math.max(1, max) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw));
  const top = Math.ceil(Math.max(1, max) / step) * step;
  return Array.from({ length: top / step + 1 }, (_, index) => index * step);
}

// Dates are labelled at a fixed interval counted back from the last day, so the spacing never varies.
export function dateTickIndexes(count) {
  const step = count <= 14 ? 2 : count <= 31 ? 7 : 14;
  const indexes = [];
  for (let index = count - 1; index >= 0; index -= step) indexes.unshift(index);
  return indexes;
}

const HEARD_LABEL = Object.fromEntries(HEARD_FROM_CHOICES.map(({ value, label }) => [value, label]));

function itemText({ name, size, quantity }) {
  const label = name ?? "Item";
  return `${label}${size ? ` (${size})` : ""} ×${quantity}`;
}

// Where one order came from, in words: its post's tracked link first, then the buyer's checkout answer.
function sourceText(order, postsByCode) {
  if (order.referral) {
    const post = postsByCode.get(order.referral);
    return post ? `Through the “${post.title}” link` : `Through tracked link ${order.referral}`;
  }
  if (order.heardFrom) return `Said ${HEARD_LABEL[order.heardFrom] ?? order.heardFrom}`;
  return "No source given";
}

/*
 * @behavior The day an officer clicked: the totals and items sold first, posts that went up that day, and
 *           each order (time, items, source) only when the officer asks for it.
 */
function DayDetails({ day, orders, dayPosts, postsByCode, headingRef, onClose }) {
  const [showOrders, setShowOrders] = useState(false);
  const listId = useId();
  const sold = new Map();
  orders.forEach((order) =>
    order.items.forEach((item) => {
      const key = `${item.name ?? "Item"}\u0000${item.size ?? ""}`;
      const previous = sold.get(key) ?? { ...item, quantity: 0 };
      sold.set(key, { ...previous, quantity: previous.quantity + item.quantity });
    }),
  );
  const soldList = [...sold.values()].sort((a, b) => b.quantity - a.quantity);
  return (
    <section className="shopInsights__dayDetails" aria-labelledby={`${listId}-title`}>
      <div className="shopInsights__dayDetailsHead">
        <div>
          <h3 id={`${listId}-title`} ref={headingRef} tabIndex={-1}>
            {formatDay(day.date)}
          </h3>
          <p className="shopAdmin__muted">
            {plural(day.orders, "order", "orders")} · {plural(day.units, "item", "items")}
          </p>
        </div>
        <button
          type="button"
          className="shopAdmin__button shopAdmin__button--ghost shopAdmin__button--small"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      {dayPosts.map((post) => (
        <p key={post.id} className="shopInsights__dayPost">
          <span className="shopInsights__marker" aria-hidden="true">
            {post.number}
          </span>
          {post.title} went up at {formatMinute(post.minute)}
        </p>
      ))}
      {orders.length === 0 ? (
        <p className="shopAdmin__muted">No orders this day.</p>
      ) : (
        <>
          <ul className="shopInsights__sold" aria-label="Items sold">
            {soldList.map((item) => (
              <li key={`${item.name}-${item.size}`}>{itemText(item)}</li>
            ))}
          </ul>
          <button
            type="button"
            className="shopAdmin__textButton shopInsights__more"
            aria-expanded={showOrders}
            aria-controls={listId}
            onClick={() => setShowOrders((shown) => !shown)}
          >
            {showOrders ? "Hide each order" : `Show each order (${orders.length})`}
          </button>
          {showOrders && (
            <ol id={listId} className="shopInsights__orders" aria-label="Orders this day">
              {orders.map((order, index) => (
                <li key={index}>
                  <span className="shopInsights__orderTime">{formatMinute(order.minute)}</span>
                  <span>{order.items.map(itemText).join(", ")}</span>
                  <span className="shopAdmin__muted">{sourceText(order, postsByCode)}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

function Chart({ daily, times, posts, view }) {
  const [active, setActive] = useState(null);
  const [selected, setSelected] = useState(null);
  const detailsHeading = useRef(null);
  const postsByCode = new Map(posts.map((post) => [post.refCode, post]));
  const plotRef = useRef(null);
  const count = daily.length;
  const timesByDay = new Map();
  times.forEach((time) => timesByDay.set(time.day, [...(timesByDay.get(time.day) ?? []), time]));
  const postsByDay = new Map();
  posts.forEach((post, index) => {
    postsByDay.set(post.day, [...(postsByDay.get(post.day) ?? []), { ...post, number: index + 1 }]);
  });
  const yTicks = countTicks(Math.max(0, ...daily.map((day) => day[view])));
  const yTop = yTicks.at(-1);
  const xTicks = dateTickIndexes(count);
  const center = (index) => `${((index + 0.5) / count) * 100}%`;

  const indexAt = (clientX) => {
    const box = plotRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return null;
    return Math.min(count - 1, Math.max(0, Math.floor(((clientX - box.left) / box.width) * count)));
  };
  const open = (index) => {
    if (index === null) return;
    setSelected(index);
    requestAnimationFrame(() => detailsHeading.current?.focus());
  };
  const onKeyDown = (event) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1 };
    if (event.key === "Home") setActive(0);
    else if (event.key === "End") setActive(count - 1);
    else if (event.key === "Escape") setActive(null);
    else if ((event.key === "Enter" || event.key === " ") && active !== null) open(active);
    else if (moves[event.key]) {
      setActive((current) =>
        current === null ? count - 1 : Math.min(count - 1, Math.max(0, current + moves[event.key])),
      );
    } else return;
    event.preventDefault();
  };

  const activeDay = active === null ? null : daily[active];
  const tip = activeDay && {
    date: formatDay(activeDay.date),
    amount: `${plural(activeDay.orders, "order", "orders")} · ${plural(activeDay.units, "item", "items")}`,
    posts: postsByDay.get(activeDay.date) ?? [],
  };
  const tipAlign = active === null ? "" : active < count * 0.2 ? " shopInsights__tooltip--start" : active > count * 0.8 ? " shopInsights__tooltip--end" : "";

  return (
    <figure className="shopInsights__chart">
      <div className="shopInsights__plotArea">
        <div className="shopInsights__yAxis" aria-hidden="true">
          {yTicks.map((tick) => (
            <span key={tick} style={{ bottom: `${(tick / yTop) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div
          ref={plotRef}
          className="shopInsights__plot"
          tabIndex={0}
          role="group"
          aria-label={`${CHART_VIEWS.find((option) => option.value === view).title}. Use the left and right arrow keys to read each day, and Enter for its details.`}
          onPointerMove={(event) => setActive(indexAt(event.clientX))}
          onClick={(event) => open(indexAt(event.clientX))}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {yTicks.map((tick) => (
            <span key={tick} className="shopInsights__gridY" style={{ bottom: `${(tick / yTop) * 100}%` }} />
          ))}
          {xTicks.map((index) => (
            <span key={index} className="shopInsights__gridX" style={{ left: center(index) }} />
          ))}
          <div className="shopInsights__columns">
            {daily.map((day, index) => {
              const dayPosts = postsByDay.get(day.date);
              return (
                <div
                  key={day.date}
                  className={[
                    "shopInsights__column",
                    active === index && "shopInsights__column--active",
                    selected === index && "shopInsights__column--selected",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {dayPosts && <span className="shopInsights__postLine" />}
                  <span
                    className={`shopInsights__bar${day[view] === 0 ? " shopInsights__bar--empty" : ""}`}
                    style={{ height: `${(day[view] / yTop) * 100}%` }}
                  />
                  {dayPosts && (
                    <span className="shopInsights__markers">
                      {dayPosts.map((post) => (
                        <span key={post.id} className="shopInsights__marker">
                          {post.number}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="shopInsights__tooltipSlot" aria-live="polite">
            {tip && (
              <div className={`shopInsights__tooltip${tipAlign}`} style={{ left: center(active) }}>
                <strong>{tip.date}</strong>
                <span>{tip.amount}</span>
                {tip.posts.map((post) => (
                  <span key={post.id} className="shopInsights__tooltipMuted">
                    Post {post.number}: {post.title}
                  </span>
                ))}
                <span className="shopInsights__tooltipHint">Click for details</span>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="shopInsights__xAxis" aria-hidden="true">
        {xTicks.map((index) => (
          <span key={index} style={{ left: center(index) }}>
            {formatDay(daily[index].date)}
          </span>
        ))}
      </div>
      <figcaption className="shopAdmin__muted">
        Each bar is one day (Pacific time). Numbered marks are the posts below. Click a day to see what sold.
      </figcaption>
      {selected !== null && daily[selected] && (
        <DayDetails
          key={daily[selected].date}
          day={daily[selected]}
          orders={timesByDay.get(daily[selected].date) ?? []}
          dayPosts={postsByDay.get(daily[selected].date) ?? []}
          postsByCode={postsByCode}
          headingRef={detailsHeading}
          onClose={() => {
            setSelected(null);
            plotRef.current?.focus();
          }}
        />
      )}
      <table className="sr-only">
        <caption>{CHART_VIEWS.find((option) => option.value === view).title}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Orders</th>
            <th scope="col">Items</th>
            <th scope="col">Posts</th>
          </tr>
        </thead>
        <tbody>
          {daily.map((day) => (
            <tr key={day.date}>
              <td>{formatDay(day.date)}</td>
              <td>{day.orders}</td>
              <td>{day.units}</td>
              <td>{(postsByDay.get(day.date) ?? []).map((post) => `Post ${post.number}`).join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/*
 * @behavior Counts the range's orders by the Pacific hour they were placed. With few orders, hours are
 *           grouped in threes so the shape isn't lost among empty hours.
 */
export function hourBins(times) {
  const size = (times.length < FEW_ORDERS ? 3 : 1) * 60;
  const bins = Array.from({ length: DAY_MINUTES / size }, (_, index) => ({
    start: index * size,
    end: (index + 1) * size,
    orders: 0,
  }));
  times.forEach((time) => {
    bins[Math.min(bins.length - 1, Math.floor(time.minute / size))].orders += 1;
  });
  return bins;
}

// { start: 1080, end: 1260 } -> "6–9 PM"; { start: 540, end: 720 } -> "9 AM–12 PM".
export function binLabel({ start, end }) {
  const [from, fromSuffix] = formatMinute(start, { short: true }).split(" ");
  const to = formatMinute(end, { short: true });
  return to.endsWith(fromSuffix) ? `${from}–${to}` : `${from} ${fromSuffix}–${to}`;
}

function HourChart({ times, days }) {
  const [active, setActive] = useState(null);
  const plotRef = useRef(null);
  const bins = hourBins(times);
  const count = bins.length;
  const yTicks = countTicks(Math.max(0, ...bins.map((bin) => bin.orders)));
  const yTop = yTicks.at(-1);
  const busiest = bins.reduce((top, bin) => (bin.orders > top.orders ? bin : top), bins[0]);
  const center = (index) => `${((index + 0.5) / count) * 100}%`;
  const grouped = count < 24;

  const indexAt = (clientX) => {
    const box = plotRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return null;
    return Math.min(count - 1, Math.max(0, Math.floor(((clientX - box.left) / box.width) * count)));
  };
  const onKeyDown = (event) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1 };
    if (event.key === "Home") setActive(0);
    else if (event.key === "End") setActive(count - 1);
    else if (event.key === "Escape") setActive(null);
    else if (moves[event.key]) {
      setActive((current) =>
        current === null ? 0 : Math.min(count - 1, Math.max(0, current + moves[event.key])),
      );
    } else return;
    event.preventDefault();
  };
  const tipAlign = active === null ? "" : active < count * 0.2 ? " shopInsights__tooltip--start" : active > count * 0.8 ? " shopInsights__tooltip--end" : "";

  return (
    <figure className="shopInsights__chart">
      <div className="shopInsights__plotArea">
        <div className="shopInsights__yAxis" aria-hidden="true">
          {yTicks.map((tick) => (
            <span key={tick} style={{ bottom: `${(tick / yTop) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div
          ref={plotRef}
          className="shopInsights__plot shopInsights__plot--static"
          tabIndex={0}
          role="group"
          aria-label="Orders by hour of day. Use the left and right arrow keys to read each hour."
          onPointerMove={(event) => setActive(indexAt(event.clientX))}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {yTicks.map((tick) => (
            <span key={tick} className="shopInsights__gridY" style={{ bottom: `${(tick / yTop) * 100}%` }} />
          ))}
          <div className="shopInsights__columns">
            {bins.map((bin, index) => (
              <div
                key={bin.start}
                className={`shopInsights__column${active === index ? " shopInsights__column--active" : ""}`}
              >
                <span
                  className={`shopInsights__bar${bin.orders === 0 ? " shopInsights__bar--empty" : ""}`}
                  style={{ height: `${(bin.orders / yTop) * 100}%` }}
                />
                {bin === busiest && bin.orders > 0 && (
                  <span
                    className="shopInsights__barValue"
                    style={{ bottom: `${(bin.orders / yTop) * 100}%` }}
                    aria-hidden="true"
                  >
                    {bin.orders}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="shopInsights__tooltipSlot" aria-live="polite">
            {active !== null && (
              <div className={`shopInsights__tooltip${tipAlign}`} style={{ left: center(active) }}>
                <strong>{binLabel(bins[active])}</strong>
                <span>{plural(bins[active].orders, "order", "orders")}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="shopInsights__xAxis" aria-hidden="true">
        {HOUR_TICKS.map((minute) => (
          <span key={minute} style={{ left: `${(minute / DAY_MINUTES) * 100}%` }}>
            {formatMinute(minute, { short: true })}
          </span>
        ))}
      </div>
      <figcaption className="shopAdmin__muted">
        {busiest.orders > 0 ? (
          <>
            Busiest: <strong>{binLabel(busiest)}</strong> ({plural(busiest.orders, "order", "orders")}).{" "}
          </>
        ) : (
          <>No orders in the last {days} days. </>
        )}
        Each bar counts the last {days} days&apos; orders by the {grouped ? "three hours" : "hour"} they were
        placed (Pacific time).
      </figcaption>
      <table className="sr-only">
        <caption>Orders by hour of day</caption>
        <thead>
          <tr>
            <th scope="col">Hours</th>
            <th scope="col">Orders</th>
          </tr>
        </thead>
        <tbody>
          {bins.map((bin) => (
            <tr key={bin.start}>
              <td>{binLabel(bin)}</td>
              <td>{bin.orders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function PostForm({ onSaved, onCancel }) {
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState("reel");
  const [publishedAt, setPublishedAt] = useState(nowForInput);
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    const when = new Date(publishedAt);
    if (!title.trim()) return setError("Give the post a name.");
    if (Number.isNaN(when.getTime())) return setError("Enter when the post went up.");
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`${API}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          format,
          publishedAt: when.toISOString(),
          ...(url.trim() ? { url: url.trim() } : {}),
        }),
      });
      if (!response.ok) {
        setError(await readError(response, "The post wasn't saved. Try again."));
        return;
      }
      const body = await response.json();
      onSaved(body.post);
    } catch {
      setError("Not saved — check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="shopInsights__form" onSubmit={submit} noValidate>
      <div className="shopInsights__fields">
        <label className="shopInsights__field shopInsights__field--wide">
          <span>Name</span>
          <input
            ref={titleRef}
            value={title}
            maxLength={80}
            placeholder="Hoodie drop reel"
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="shopInsights__field">
          <span>Type</span>
          <select value={format} onChange={(event) => setFormat(event.target.value)}>
            {POST_FORMATS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="shopInsights__field">
          <span>Posted on</span>
          <input type="datetime-local" value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} />
        </label>
        <label className="shopInsights__field shopInsights__field--wide">
          <span>
            Instagram link <span className="shopAdmin__muted">(optional)</span>
          </span>
          <input
            type="url"
            value={url}
            placeholder="https://www.instagram.com/reel/…"
            onChange={(event) => setUrl(event.target.value)}
          />
        </label>
      </div>
      {error && (
        <p className="shopInsights__error" role="alert">
          {error}
        </p>
      )}
      <div className="shopInsights__formButtons">
        <button type="button" className="shopAdmin__button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="shopAdmin__button shopAdmin__button--primary" disabled={saving}>
          {saving ? "Saving…" : "Save post"}
        </button>
      </div>
    </form>
  );
}

/*
 * @behavior Lines the posts up on one scale: each row runs from the orders in the days before a post to the
 *           orders in the days after it, so officers can see which posts moved sales the most.
 */
function PostCompare({ posts, windowDays }) {
  const max = Math.max(1, ...posts.flatMap((post) => [post.before, post.after]));
  const at = (value) => `${(value / max) * 100}%`;
  return (
    <figure className="shopInsights__dumbbellChart">
      <figcaption className="shopInsights__dumbbellLegend">
        <span>
          <span className="shopInsights__dumbbellDot shopInsights__dumbbellDot--before" aria-hidden="true" />
          {windowDays} days before
        </span>
        <span>
          <span className="shopInsights__dumbbellDot shopInsights__dumbbellDot--after" aria-hidden="true" />
          {windowDays} days after
        </span>
      </figcaption>
      <ol className="shopInsights__dumbbells" aria-label="Orders before and after each post">
        {posts.map((post, index) => {
          const low = Math.min(post.before, post.after);
          const high = Math.max(post.before, post.after);
          return (
            <li key={post.id} className="shopInsights__dumbbell">
              <span className="shopInsights__marker" aria-hidden="true">
                {index + 1}
              </span>
              <span className="shopInsights__dumbbellTitle">{post.title}</span>
              <span className="shopInsights__dumbbellTrack" aria-hidden="true">
                <span
                  className="shopInsights__dumbbellLine"
                  style={{ left: at(low), width: `${((high - low) / max) * 100}%` }}
                />
                <span
                  className="shopInsights__dumbbellDot shopInsights__dumbbellDot--before"
                  style={{ left: at(post.before) }}
                />
                <span
                  className="shopInsights__dumbbellDot shopInsights__dumbbellDot--after"
                  style={{ left: at(post.after) }}
                />
              </span>
              <span className="shopInsights__dumbbellValues">
                <span aria-hidden="true">
                  {post.before} → {post.after}
                </span>
                <span className="sr-only">
                  {post.before} before, {post.after} after
                </span>
                {post.windowOpen && <span className="shopAdmin__muted"> so far</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

// Posts whose before-and-after windows reach another post, so the same orders are counted for both.
function overlappingPosts(posts, windowDays) {
  const windowMs = windowDays * DAY_MS;
  const times = posts.map((post) => Date.parse(post.publishedAt));
  return new Set(
    posts
      .filter((post, index) => times.some((time, other) => other !== index && Math.abs(time - times[index]) < windowMs))
      .map((post) => post.id),
  );
}

function PostCard({ post, number, windowDays, overlaps, onDelete }) {
  return (
    <li className="shopInsights__post">
      <div className="shopInsights__postHead">
        <span className="shopInsights__marker shopInsights__marker--large" aria-hidden="true">
          {number}
        </span>
        <div className="shopInsights__postTitle">
          <h3>{post.title}</h3>
          <p className="shopAdmin__muted">
            {FORMAT_LABEL[post.format] ?? post.format} · {postedLabel.format(new Date(post.publishedAt))}
            {post.url && (
              <>
                {" · "}
                <a className="shopAdmin__link" href={post.url} target="_blank" rel="noreferrer">
                  View post ↗
                </a>
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          className="shopAdmin__button shopAdmin__button--ghost shopAdmin__button--small"
          aria-label={`Delete ${post.title}`}
          onClick={() => onDelete(post)}
        >
          Delete
        </button>
      </div>
      <dl className="shopInsights__compare">
        <div>
          <dt>{windowDays} days before</dt>
          <dd>{post.before}</dd>
        </div>
        <div>
          <dt>{windowDays} days after</dt>
          <dd>{post.after}</dd>
        </div>
        <div>
          <dt>Through its link</dt>
          <dd>{post.viaLink}</dd>
        </div>
      </dl>
      <p className="shopInsights__lift">{describeLift({ ...post, windowDays })}</p>
      {overlaps && (
        <p className="shopInsights__overlap">
          Another post went up within {windowDays} days of this one, so some orders are counted for both.
          The tracked link count is the clearer signal.
        </p>
      )}
      <CopyLink refCode={post.refCode} label="Tracked link — put this in the bio or story link" />
    </li>
  );
}

function HeardFrom({ heardFrom }) {
  // Most common answer first; ties keep the checkout order, and "Didn't answer" stays last.
  const rows = [
    ...HEARD_FROM_CHOICES.map(({ value, label }) => ({ key: value, label, count: heardFrom[value] ?? 0 })).sort(
      (a, b) => b.count - a.count,
    ),
    { key: "unanswered", label: "Didn't answer", count: heardFrom.unanswered ?? 0 },
  ];
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="shopInsights__heard" aria-label="How buyers heard about the sale">
      {rows.map((row) => (
        <li key={row.key} className={row.key === "unanswered" ? "shopInsights__heardRow--muted" : undefined}>
          <span className="shopInsights__heardLabel">{row.label}</span>
          <span className="shopInsights__heardTrack" aria-hidden="true">
            <span style={{ width: `${(row.count / max) * 100}%` }} />
          </span>
          <span className="shopInsights__heardCount">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

const saleDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: TIME_ZONE });

// "Oct 13 to Dec 1, 2026", or one date for a one-day drop.
function formatSaleDates({ opensAt, closesAt }) {
  const [opened, closed] = [opensAt, closesAt].map((iso) => saleDay.format(new Date(iso)));
  if (opened === closed) return opened;
  const [openedDay, openedYear] = opened.split(", ");
  return closed.endsWith(openedYear) ? `${openedDay} to ${closed}` : `${opened} to ${closed}`;
}

export default function ShopInsightsPage() {
  const { isAuthenticated, user, signIn } = useAuthContext();
  const [view, setView] = useState("loading");
  const [drops, setDrops] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loadingDropId, setLoadingDropId] = useState(null);
  const [failedLoad, setFailedLoad] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [savedPost, setSavedPost] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [status, setStatus] = useState("");
  const latestRequest = useRef(null);
  const logButton = useRef(null);

  // Resolves to the drop's summary, or null when it didn't load. A newer call replaces one still running.
  const loadDrop = useCallback(async (dropId) => {
    latestRequest.current?.abort();
    const request = new AbortController();
    latestRequest.current = request;
    setLoadingDropId(dropId ?? null);
    setFailedLoad(null);
    try {
      const query = dropId ? `?drop=${encodeURIComponent(dropId)}` : "";
      const response = await fetch(`${API}${query}`, { signal: request.signal });
      const body = response.ok ? await response.json() : null;
      if (request.signal.aborted) return null;
      setLoadingDropId(null);
      if (response.status === 401) setView("signedOut");
      else if (response.status === 403) setView("forbidden");
      else if (!body) setFailedLoad({ dropId });
      else {
        setDrops(body.drops);
        setSummary(body.summary);
        setView("loaded");
      }
      return body?.summary ?? null;
    } catch {
      if (request.signal.aborted) return null;
      setLoadingDropId(null);
      setFailedLoad({ dropId });
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setView("signedOut");
      setSummary(null);
      return undefined;
    }
    setView((shown) => (shown === "loaded" ? shown : "loading"));
    loadDrop();
    return () => latestRequest.current?.abort();
  }, [isAuthenticated, user, loadDrop]);

  const onSaved = async (post) => {
    setFormOpen(false);
    setStatus(`Saved ${post.title}.`);
    const reloaded = await loadDrop(summary.drop.id);
    const countsForAnotherDrop = reloaded !== null && !reloaded.posts.some(({ id }) => id === post.id);
    setSavedPost({ ...post, countsForAnotherDrop });
  };

  const deletePost = async (post) => {
    try {
      const response = await fetch(`${API}/posts/${post.id}`, { method: "DELETE" });
      if (!response.ok && response.status !== 404) {
        setStatus(await readError(response, "The post wasn't deleted. Try again."));
        return;
      }
      if (savedPost?.id === post.id) setSavedPost(null);
      setStatus(`Deleted ${post.title}.`);
      loadDrop(summary.drop.id);
    } catch {
      setStatus("Not deleted — check your connection and try again.");
    }
  };

  const linkOrders = summary?.posts.reduce((sum, post) => sum + post.viaLink, 0) ?? 0;
  const loaded = view === "loaded" && summary;
  const overlaps = loaded ? overlappingPosts(summary.posts, summary.windowDays) : new Set();
  const failedToSwitch = loaded && failedLoad?.dropId && failedLoad.dropId !== summary.drop.id;

  return (
    <div className="shopAdmin">
      <AdminBar />
      <main className="shopAdmin__main">
        <div className="shopAdmin__heading">
          <h1 className="shopAdmin__title">Insights</h1>
          <p className="shopAdmin__muted">
            See how a drop sold and which posts helped. Dropped and refunded orders aren't counted.
          </p>
        </div>

        {view === "signedOut" && (
          <section className="shopAdmin__panel">
            <h2>Sign in to see insights</h2>
            <p>This page is for IUGA officers who review shop orders.</p>
            <button type="button" className="shopAdmin__button shopAdmin__button--primary" onClick={signIn}>
              Sign in with UW NetID
            </button>
          </section>
        )}

        {view === "forbidden" && (
          <section className="shopAdmin__panel">
            <h2>No access to insights</h2>
            <p>This page is for IUGA officers who review shop orders.</p>
            <p>Ask an officer who manages roles to give you order review access.</p>
          </section>
        )}

        {view === "loading" && !failedLoad && <p role="status">Loading insights…</p>}

        {view === "loading" && failedLoad && (
          <section className="shopAdmin__panel">
            <h2>Insights didn't load</h2>
            <p>Check your connection and try again.</p>
            <button type="button" className="shopAdmin__button" onClick={() => loadDrop()}>
              Try again
            </button>
          </section>
        )}

        <p className="sr-only" role="status">
          {status}
        </p>

        {view === "loaded" && !summary && (
          <section className="shopAdmin__panel">
            <h2>No drops yet</h2>
            <p>Sales show here once the shop's first drop opens.</p>
          </section>
        )}

        {loaded && (
          <>
            <div className="shopInsights__controls">
              <label className="shopInsights__field">
                <span>Drop</span>
                <select
                  value={loadingDropId ?? summary.drop.id}
                  onChange={(event) => {
                    setSavedPost(null);
                    loadDrop(event.target.value);
                  }}
                >
                  {drops.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <p className="shopAdmin__muted">{formatSaleDates(summary.drop)}</p>
            </div>

            {failedLoad && (
              <p className="shopInsights__error" role="alert">
                {failedToSwitch
                  ? `${drops.find(({ id }) => id === failedLoad.dropId).name} didn't load. This is still ${summary.drop.name}.`
                  : "This drop didn't refresh, so it may be out of date. Reload the page to try again."}
              </p>
            )}

            <div className="shopAdmin__overview shopInsights__overview" role="group" aria-label="Totals">
              {[
                ["Orders", summary.totals.orders, "in this drop"],
                ["Items sold", summary.totals.units, "in this drop"],
                ["Sales", formatCents(summary.totals.salesCents), "paid and unconfirmed orders"],
                ["From tracked links", linkOrders, "orders through a post's link"],
              ].map(([label, value, note]) => (
                <div key={label} className="shopAdmin__stat">
                  <span className="shopAdmin__statLabel">{label}</span>
                  <span className="shopAdmin__statValue">{value}</span>
                  <span className="shopAdmin__statNote">{note}</span>
                </div>
              ))}
            </div>

            {summary.totals.orders === 0 ? (
              <p className="shopInsights__empty">No orders yet. They show here as they come in.</p>
            ) : (
              <>
                <section className="shopInsights__section" aria-labelledby="insightsChartTitle">
                  <h2 id="insightsChartTitle">Orders since opening</h2>
                  <DropSalesChart key={summary.drop.id} daily={summary.daily} posts={summary.posts} />
                </section>
                <section className="shopInsights__section" aria-labelledby="insightsSoldTitle">
                  <h2 id="insightsSoldTitle">What sold</h2>
                  <DropProducts products={summary.products} />
                </section>
              </>
            )}

            <section className="shopInsights__section" aria-labelledby="insightsPostsTitle">
              <div className="shopInsights__sectionHead">
                <h2 id="insightsPostsTitle">Posts</h2>
                {!formOpen && (
                  <button
                    ref={logButton}
                    type="button"
                    className="shopAdmin__button shopAdmin__button--primary"
                    onClick={() => {
                      setFormOpen(true);
                      setSavedPost(null);
                    }}
                  >
                    Log a post
                  </button>
                )}
              </div>
              <p className="shopAdmin__muted">
                Log each post when it goes up. Every post gets its own tracked link: orders placed after
                someone opens the shop from it are counted for that post.
              </p>

              {formOpen && (
                <PostForm
                  onSaved={onSaved}
                  onCancel={() => {
                    setFormOpen(false);
                    requestAnimationFrame(() => logButton.current?.focus());
                  }}
                />
              )}

              {savedPost && (
                <div className="shopInsights__saved">
                  <p>
                    <strong>{savedPost.title}</strong> is logged. Share this link instead of the plain shop link
                    so its orders are counted.
                    {savedPost.countsForAnotherDrop && " It counts for another drop, so it isn't listed here."}
                  </p>
                  <CopyLink refCode={savedPost.refCode} label="Tracked link" />
                </div>
              )}

              {summary.posts.length === 0 ? (
                <p className="shopInsights__empty">
                  No posts logged for {summary.drop.name}. Log one to see how sales moved around it.
                </p>
              ) : (
                <>
                {summary.posts.length >= 2 && (
                  <PostCompare posts={summary.posts} windowDays={summary.windowDays} />
                )}
                <ol className="shopInsights__posts">
                  {summary.posts.map((post, index) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      number={index + 1}
                      windowDays={summary.windowDays}
                      overlaps={overlaps.has(post.id)}
                      onDelete={setDeleting}
                    />
                  ))}
                </ol>
                </>
              )}
            </section>

            <section className="shopInsights__section" aria-labelledby="insightsHeardTitle">
              <div className="shopInsights__sectionHead">
                <h2 id="insightsHeardTitle">How buyers heard about the sale</h2>
              </div>
              <p className="shopAdmin__muted">From the optional question at checkout.</p>
              <HeardFrom heardFrom={summary.heardFrom} />
            </section>

            <p className="shopInsights__footnote shopAdmin__muted">
              Orders often rise for more than one reason, such as a class announcement or a restock, so a jump
              after a post is a hint, not proof. Tracked links and checkout answers are the stronger signals.
            </p>
          </>
        )}

        <Modal open={deleting !== null} title="Delete this post?" onClose={() => setDeleting(null)}>
          {(close) => (
            <>
              <p>
                {deleting?.title} comes off the chart. Orders already placed through its link stay as they are.
              </p>
              <ModalButtons
                close={close}
                confirmLabel="Delete post"
                danger
                onConfirm={() => deletePost(deleting)}
              />
            </>
          )}
        </Modal>
      </main>
    </div>
  );
}
