import Card from "./Card";
import { isSameDay } from "../../utils/calendar/calendar";

/*
Purpose: Draw the month card while its events load: the same frame as the loaded month, with day numbers and event chips as pulsing placeholders.
Expected Request Information: title (the month's name and year) and rows (the weeks buildMonthGrid returns).
Expected Response Information: The month's layout with placeholder fills, hidden from assistive technology; the page announces the loading state separately.
*/

// Which grid positions get placeholder chips, and how many, so the same month
// always draws the same way while it loads.
const CHIP_CELLS = { 3: 1, 9: 2, 14: 1, 18: 2, 23: 1, 27: 1 };

function MonthSkeleton({ title, rows }) {
    const positions = new Map();
    rows.flat().forEach((cell, index) => positions.set(cell.id, index));
    const today = new Date();

    const renderDay = (cell) => {
        const chips = CHIP_CELLS[positions.get(cell.id)] ?? 0;
        const classes = ["pad"];
        if (!cell.inMonth) classes.push("pad--out");
        if (isSameDay(cell.date, today)) classes.push("pad--today");

        return (
            <div className={classes.join(" ")}>
                <span className="pad__open sk-open">
                    <span className="sk sk-day" />
                </span>
                {chips > 0 && (
                    <span className="pad__events">
                        {Array.from({ length: chips }, (_, index) => (
                            <span className="pad__event sk" key={index} />
                        ))}
                    </span>
                )}
            </div>
        );
    };

    return (
        <div aria-hidden="true" className="month-skeleton">
            <Card title={title} rows={rows} renderDay={renderDay} className="card--month" />
        </div>
    );
}

export default MonthSkeleton;
