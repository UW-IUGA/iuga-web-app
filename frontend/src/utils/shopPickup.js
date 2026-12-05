/*
 * Purpose: Read and word the shop's pickup schedule, which officers set on the admin Schedule page.
 * Authentication/Authorization Requirements: Reading is public; saving needs the shop.purchases.review permission
 *          (checked by the server).
 * Expected Request Information: GET and PUT /api/v1/shop/pickup.
 * Expected Response Information: { location, room, slots: [{ date, startMinute, endMinute }] }; dates are Pacific
 *          YYYY-MM-DD and minutes are after Pacific midnight.
 */

export const PICKUP_API = "/api/v1/shop/pickup";

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function calendarParts(date) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

/** "MON, 12/7" */
export function formatPickupDay(date) {
  const { month, day, weekday } = calendarParts(date);
  return `${WEEKDAYS[weekday]}, ${month}/${day}`;
}

function clock(minute) {
  const hours = Math.floor(minute / 60) % 24;
  const minutes = minute % 60;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return { text: minutes === 0 ? `${hour12}` : `${hour12}:${String(minutes).padStart(2, "0")}`, pm: hours >= 12 };
}

/** "12–4PM", or "10AM–2PM" when the range crosses noon. */
export function formatPickupHours(startMinute, endMinute) {
  const start = clock(startMinute);
  const end = clock(endMinute);
  const endLabel = `${end.text}${end.pm ? "PM" : "AM"}`;
  if (start.pm === end.pm) return `${start.text}–${endLabel}`;
  return `${start.text}${start.pm ? "PM" : "AM"}–${endLabel}`;
}

/**
 * @behavior Groups pickup days that share hours, so "MON, 12/7 & THU, 12/10 · 12–4PM" reads as one line.
 * @returns {Array<{ days: string, hours: string }>} in date order
 */
export function pickupLines(slots) {
  const groups = [];
  for (const slot of slots) {
    const hours = formatPickupHours(slot.startMinute, slot.endMinute);
    const group = groups.find((entry) => entry.hours === hours);
    if (group) group.dates.push(slot.date);
    else groups.push({ hours, dates: [slot.date] });
  }
  return groups.map(({ hours, dates }) => {
    const days = dates.map(formatPickupDay);
    const joined = days.length > 1 ? `${days.slice(0, -1).join(", ")} & ${days.at(-1)}` : days[0];
    return { days: joined, hours };
  });
}

export function hasPickupSchedule(pickup) {
  return Boolean(pickup && pickup.location && pickup.slots.length > 0);
}

/** "12:00" for an <input type="time">. */
export function minuteToTimeInput(minute) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

/** Minutes after midnight from an <input type="time"> value, or null when empty. */
export function timeInputToMinute(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
