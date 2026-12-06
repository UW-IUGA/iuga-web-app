import { useLayoutEffect, useMemo, useRef, useState } from "react";
import useNow from "../../hooks/useNow";
import {
    colorForLabels,
    formatClockTime,
    formatWeekday,
    GRID_HOUR_HEIGHT,
    GRID_MIN_TILE_MINUTES,
    overlapBox,
    zonedParts,
} from "../../utils/calendar/calendar";
import { firstEvent, scrollTopFor } from "../../utils/calendar/gridScroll";

// Where to land on a day or week with no events, other than today.
// Mid-morning shows a likely stretch rather than six empty hours above it.
const DEFAULT_SCROLL_HOUR = 7;

const MIN_LANE_WIDTH = 64;
const MIN_MINUTES_FOR_TIME = 50;

const HOURS = Array.from({ length: 24 }, (_, index) => index);

// Derived from the hour index rather than a Date, so the gutter labels cannot
// drift by an hour across a DST transition.
function hourLabel(hour) {
    if (hour === 0) return "12 AM";
    if (hour < 12) return `${hour} AM`;
    if (hour === 12) return "12 PM";
    return `${hour - 12} PM`;
}

/**
 * The scrolling time grid. Takes ready-built day columns, so the week and day
 * views share one component with a different column count. Event and column
 * presses are reported to the caller; the selected event stays the caller's.
 */
function TimeGrid({ columns, onPickEvent, openEventKey = null, onPickColumn, onViewDay }) {
    const scrollRef = useRef(null);
    const bodyRef = useRef(null);
    const [laneLimit, setLaneLimit] = useState(Infinity);

    useLayoutEffect(() => {
        if (!onViewDay) return;
        const column = bodyRef.current?.querySelector(".grid__col");
        if (!column) return;
        const measure = () => {
            const width = column.clientWidth;
            if (width) setLaneLimit(Math.max(1, Math.floor(width / MIN_LANE_WIDTH)));
        };
        measure();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(measure);
        observer.observe(column);
        return () => observer.disconnect();
    }, [columns.length, onViewDay]);
    const now = useNow();
    const nowParts = zonedParts(now);

    const nowFraction = ((nowParts.hour * 60 + nowParts.minute) / 1440) * 100;
    const anyToday = useMemo(() => columns.some((column) => column.isToday), [columns]);

    // Each day or week opens with its first event at the top, so nobody has to
    // scroll to find what is on. With no events it opens two hours before now
    // for today, or mid-morning. Keyed by the days shown rather than the
    // columns' identity, so a date picked inside the same week does not move
    // the view out from under the viewer. The first event's start is in the key
    // too: the grid is up while the event list loads, so it lands again once the
    // events arrive, but a reload of the same list leaves it alone. Before paint,
    // so it never flashes at midnight first.
    const first = firstEvent(columns);
    const scrollKey = `${columns.map((column) => column.key).join()}|${first?.startMinutes ?? ""}`;
    useLayoutEffect(() => {
        const scroller = scrollRef.current;
        if (!scroller) return;
        scroller.scrollTop = first
            ? scrollTopFor(first, GRID_HOUR_HEIGHT)
            : (anyToday ? Math.max(nowParts.hour - 2, 0) : DEFAULT_SCROLL_HOUR) * GRID_HOUR_HEIGHT;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scrollKey]);

    return (
        <div className={`grid${onPickColumn ? " grid--tap-days" : ""}`} style={{ "--grid-cols": columns.length }}>
            {/* Scrolls on its own, with the day headers stuck to its top. It has a tab
          stop of its own: in a day with no events there is nothing else to focus,
          and without one a keyboard could not scroll it (WCAG 2.1.1). Focused, the
          arrow keys and Page Up / Down move through the day. */}
            <div className="grid__scroll" ref={scrollRef} tabIndex={0} role="region" aria-label="Schedule">
                {/* Inside the scroller, stuck to its top, rather than above it. Above
            it, the head kept the full width while a scrollbar took its share
            from the days alone, so the columns slid out from under their
            weekdays. In here both share one width, scrollbar or none. */}
                <div className="grid__head">
                    <div className="grid__gutter-head" aria-hidden="true" />
                    {/* Labels, not controls: a click on a weekday leaves the view where
              it is. The event popover's View day, the view switch and the date
              picker are the ways to a day. */}
                    {columns.map((column) => (
                        <div
                            key={column.key}
                            className={`grid__dayhead${column.isToday ? " grid__dayhead--today" : ""}`}
                            aria-current={column.isToday ? "date" : undefined}
                        >
                            <span className="grid__dayhead-name">{formatWeekday(column.date)}</span>
                            <span className="grid__dayhead-number">{column.parts.day}</span>
                        </div>
                    ))}
                </div>

                <div className="grid__body" ref={bodyRef}>
                    <div className="grid__gutter" aria-hidden="true">
                        {HOURS.map((hour) => (
                            <div className="grid__gutter-cell" key={hour}>
                                {hour !== 0 && <span>{hourLabel(hour)}</span>}
                            </div>
                        ))}
                    </div>

                    {columns.map((column, columnIndex) => (
                        // On a phone, a press on a day's empty space goes to the day; a
                        // press on an event still opens it. A pointer shortcut only, so
                        // not a tab stop: a keyboard reaches the day from an event's View
                        // day, the view switch or the date picker.
                        <div
                            className="grid__col"
                            key={column.key}
                            onClick={onPickColumn ? () => onPickColumn(column.date) : undefined}
                        >
                            {HOURS.map((hour) => (
                                <div className="grid__hour" key={hour} />
                            ))}

                            {column.isToday && (
                                <div className="grid__now" style={{ top: `${nowFraction}%` }}>
                                    <span className="grid__now-dot" />
                                </div>
                            )}

                            {column.events.map((item) => {
                                const key = `${item.event.id}-${item.startMinutes}`;
                                if (onViewDay && item.columnCount > laneLimit) {
                                    return item.clusterSize ? (
                                        <button
                                            key={key}
                                            type="button"
                                            className="grid__event grid__event--button grid__event--more"
                                            aria-label={`View ${item.clusterSize} more events on ${formatWeekday(column.date)} ${column.parts.day}`}
                                            style={{
                                                top: `${item.top}%`,
                                                height: `${(GRID_MIN_TILE_MINUTES * GRID_HOUR_HEIGHT) / 60}px`,
                                            }}
                                            onClick={(click) => {
                                                click.stopPropagation();
                                                onViewDay(column.date);
                                            }}
                                        >
                                            <span>+{item.clusterSize}</span> <span>more</span>
                                        </button>
                                    ) : null;
                                }

                                const box =
                                    item.overBackdrop && item.columnCount === 1
                                        ? { left: 12, width: 88 }
                                        : overlapBox(item.columnIndex, item.columnCount);
                                const compact = item.displayEndMinutes - item.startMinutes < MIN_MINUTES_FOR_TIME;
                                const Event = onPickEvent ? "button" : "div";
                                const eventButtonProps = onPickEvent
                                    ? {
                                          type: "button",
                                          "data-popover-trigger": "",
                                          "aria-haspopup": "dialog",
                                          "aria-expanded": openEventKey === `${column.key}|${key}`,
                                          onClick: (click) => {
                                              // The event, not the day: keep it from the
                                              // column's tap-to-day beneath.
                                              click.stopPropagation();
                                              onPickEvent({
                                                  event: item.event,
                                                  date: column.date,
                                                  columnIndex,
                                                  key: `${column.key}|${key}`,
                                                  el: click.currentTarget,
                                              });
                                          },
                                      }
                                    : {};

                                return (
                                    <Event
                                        key={key}
                                        className={`grid__event${onPickEvent ? " grid__event--button" : ""}${item.isBackdrop ? " grid__event--backdrop" : ""}`}
                                        {...eventButtonProps}
                                        style={{
                                            top: `${item.top}%`,
                                            height: `${item.height}%`,
                                            // A pixel in from each side, so the event never touches
                                            // the day's borders.
                                            left: `calc(${box.left}% + 1px)`,
                                            width: `calc(${box.width}% - 2px)`,
                                            backgroundColor: colorForLabels(item.event.labels),
                                        }}
                                    >
                                        {/* Spans, not paragraphs: a button may only hold phrasing
                        content. */}
                                        <span className="grid__event-name">{item.event.name}</span>
                                        <span className={`grid__event-time${compact ? " sr-only" : ""}`}>
                                            {formatClockTime(item.event.start)}
                                        </span>
                                    </Event>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export default TimeGrid;
