import { useId } from "react";
import { colorForLabels, EVENT_LABELS } from "../../utils/calendar/calendar";

// What the event colours mean, and the filter over them. Each tag keeps the key's
// colour square, filled while its events show and hollow once they are hidden,
// and is pressed to turn them on or off. Every tag is spelled out beside its colour,
// so nothing rests on colour alone (WCAG 1.4.1). Underneath, each is a real
// checkbox, so a keyboard and a screen reader use it as they would any other.
//
// `layout` is "column" under the mini month, where the sidebar is narrow and tall,
// and "row" in the controls, beside the range, where each tag is a chip.
// `className` lets a caller limit where a copy shows (see .eventFilter--narrowOnly).
// The filter's state is the caller's (useTagFilter), so both copies agree.
function Legend({ layout = "row", className, isTagShown, onToggle, onShowAll, isFiltered }) {
    const headingId = useId();

    return (
        <div
            className={["eventFilter", `eventFilter--${layout}`, className].filter(Boolean).join(" ")}
            role="group"
            aria-labelledby={headingId}
        >
            <span id={headingId} className="eventFilter__heading">
                Filter
            </span>

            <ul className="eventFilter__items">
                {EVENT_LABELS.map((tag) => {
                    const shown = isTagShown(tag);
                    return (
                        <li key={tag}>
                            <label className={`eventFilter__toggle${shown ? "" : " eventFilter__toggle--off"}`}>
                                <input
                                    type="checkbox"
                                    className="eventFilter__input"
                                    checked={shown}
                                    onChange={() => onToggle(tag)}
                                />
                                {/* The key's square, which shows the checkbox's state: the input itself is hidden. */}
                                <span
                                    className="eventFilter__color"
                                    aria-hidden="true"
                                    style={{ "--event-filter-color": colorForLabels([tag]) }}
                                />
                                {tag}
                            </label>
                        </li>
                    );
                })}
            </ul>

            {isFiltered && (
                <button type="button" className="eventFilter__showAll" onClick={onShowAll}>
                    Show all
                </button>
            )}
        </div>
    );
}

export default Legend;
