/*
Purpose: Draw how one drop's orders added up, day by day from the day it opened, with social posts on their day.
Authentication/Authorization Requirements: N/A (the page that renders it checks access)
Expected Request Information: daily: [{ date: "YYYY-MM-DD", orders }] in order; posts: [{ id, day, title }], numbered
  in the order given.
Expected Response Information: A line chart read by pointer or arrow keys, with a table for screen readers.
*/

import { useRef, useState } from "react";

const TICK_STEPS = [1, 2, 7, 14, 28];
const MAX_DATE_TICKS = 7;

const dayLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

// "2030-03-01" -> "Mar 1"
function formatDay(key) {
  return dayLabel.format(new Date(`${key}T00:00:00Z`));
}

// Round gridline steps (1, 2, 5, 10, 20…) that reach the final total.
function countTicks(max) {
  const raw = Math.max(1, max) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw));
  const top = Math.ceil(Math.max(1, max) / step) * step;
  return Array.from({ length: top / step + 1 }, (_, index) => index * step);
}

// Dates are labelled at a fixed interval from opening day, so the spacing never varies.
export function dateTickIndexes(count) {
  const step = TICK_STEPS.find((days) => count / days <= MAX_DATE_TICKS) ?? Math.ceil(count / MAX_DATE_TICKS);
  return Array.from({ length: Math.ceil(count / step) }, (_, index) => index * step);
}

function addUp(daily) {
  let total = 0;
  return daily.map((day) => {
    total += day.orders;
    return { ...day, total };
  });
}

export default function DropSalesChart({ daily, posts }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const plotRef = useRef(null);
  const days = addUp(daily);
  const lastIndex = days.length - 1;
  const orderCount = days[lastIndex].total;
  const yTicks = countTicks(orderCount);
  const yTop = yTicks.at(-1);
  const numberedPosts = posts.map((post, index) => ({ ...post, number: index + 1 }));
  const postsOn = (date) => numberedPosts.filter((post) => post.day === date);

  const percentAcross = (index) => ((index + 0.5) / days.length) * 100;
  const percentUp = (total) => (total / yTop) * 100;
  const linePoints = days.map((day, index) => `${percentAcross(index)},${100 - percentUp(day.total)}`).join(" ");

  const readDayAt = (clientX) => {
    const box = plotRef.current.getBoundingClientRect();
    if (box.width === 0) return;
    const index = Math.floor(((clientX - box.left) / box.width) * days.length);
    setActiveIndex(Math.min(lastIndex, Math.max(0, index)));
  };
  const onKeyDown = (event) => {
    const from = activeIndex ?? lastIndex;
    const destinations = {
      ArrowLeft: Math.max(0, from - 1),
      ArrowRight: Math.min(lastIndex, from + 1),
      Home: 0,
      End: lastIndex,
      Escape: null,
    };
    if (!(event.key in destinations)) return;
    setActiveIndex(destinations[event.key]);
    event.preventDefault();
  };

  const activeDay = activeIndex === null ? null : days[activeIndex];
  const readingEdge =
    activeIndex === null ? "" : percentAcross(activeIndex) < 20 ? "--start" : percentAcross(activeIndex) > 80 ? "--end" : "";

  return (
    <figure className="shopInsights__chart">
      <div className="shopInsights__plotArea">
        <div className="shopInsights__yAxis" aria-hidden="true">
          {yTicks.map((tick) => (
            <span key={tick} style={{ bottom: `${percentUp(tick)}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div
          ref={plotRef}
          className="shopInsights__plot shopInsights__plot--line"
          tabIndex={0}
          role="group"
          aria-label="Orders since opening. Use the left and right arrow keys to read each day."
          onPointerMove={(event) => readDayAt(event.clientX)}
          onPointerDown={(event) => readDayAt(event.clientX)}
          onPointerLeave={() => setActiveIndex(null)}
          onBlur={() => setActiveIndex(null)}
          onKeyDown={onKeyDown}
        >
          {yTicks.map((tick) => (
            <span key={tick} className="shopInsights__gridY" style={{ bottom: `${percentUp(tick)}%` }} />
          ))}
          {days.map((day, index) => {
            const dayPosts = postsOn(day.date);
            if (dayPosts.length === 0) return null;
            return (
              <span key={day.date} className="shopInsights__postDay" style={{ left: `${percentAcross(index)}%` }}>
                <span className="shopInsights__postLine" />
                <span className="shopInsights__markers" aria-hidden="true">
                  {dayPosts.map((post) => (
                    <span key={post.id} className="shopInsights__marker">
                      {post.number}
                    </span>
                  ))}
                </span>
              </span>
            );
          })}
          <svg className="shopInsights__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={linePoints} />
          </svg>
          <span
            className="shopInsights__lineEnd"
            style={{ left: `${percentAcross(lastIndex)}%`, bottom: `${percentUp(orderCount)}%` }}
            aria-hidden="true"
          />
          {activeDay && (
            <span
              className="shopInsights__lineReading"
              style={{ left: `${percentAcross(activeIndex)}%`, bottom: `${percentUp(activeDay.total)}%` }}
              aria-hidden="true"
            />
          )}
          <div className="shopInsights__tooltipSlot" role="status">
            {activeDay && (
              <div
                className={`shopInsights__tooltip${readingEdge && ` shopInsights__tooltip${readingEdge}`}`}
                style={{ left: `${percentAcross(activeIndex)}%` }}
              >
                <strong>{formatDay(activeDay.date)}</strong>
                <span>
                  {activeDay.total} {activeDay.total === 1 ? "order" : "orders"} so far
                </span>
                <span className="shopInsights__tooltipMuted">{activeDay.orders} that day</span>
                {postsOn(activeDay.date).map((post) => (
                  <span key={post.id} className="shopInsights__tooltipMuted">
                    Post {post.number}: {post.title}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="shopInsights__xAxis" aria-hidden="true">
        {dateTickIndexes(days.length).map((index) => (
          <span key={index} style={{ left: `${percentAcross(index)}%` }}>
            {formatDay(days[index].date)}
          </span>
        ))}
      </div>
      <figcaption className="shopAdmin__muted">
        Every order so far, added up day by day (Pacific time). Numbered marks are the posts below.
      </figcaption>
      <table className="sr-only">
        <caption>Orders since opening</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Orders that day</th>
            <th scope="col">Orders so far</th>
            <th scope="col">Posts</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <td>{formatDay(day.date)}</td>
              <td>{day.orders}</td>
              <td>{day.total}</td>
              <td>
                {postsOn(day.date)
                  .map((post) => `Post ${post.number}`)
                  .join(", ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
