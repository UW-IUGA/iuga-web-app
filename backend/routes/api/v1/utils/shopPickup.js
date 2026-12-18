/*
Purpose: The shop's pickup schedule: where buyers collect orders and on which days and hours. Officers set it on the
         admin Schedule page; checkout and the order confirmation read it, so a new board changes pickup without a
         deploy. Stored on the StoreSettings document (key "shop").
*/

export const PICKUP_TIME_ZONE = "America/Los_Angeles";
export const MAX_PICKUP_SLOTS = 12;
export const MAX_PICKUP_TEXT = 80;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const pacificDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: PICKUP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * @behavior The Pacific calendar day of an instant, as YYYY-MM-DD.
 */
export function pacificDate(ms) {
  return pacificDayFormat.format(new Date(ms));
}

function isCalendarDate(value) {
  const match = typeof value === "string" ? DATE_PATTERN.exec(value) : null;
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function readText(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function bySlotTime(a, b) {
  return a.date.localeCompare(b.date) || a.startMinute - b.startMinute;
}

/**
 * @behavior Checks an officer's pickup schedule. Slots come back sorted by day and time.
 * @returns {{ fields: { pickupLocation, pickupRoom, pickupSlots } } | { error: string }}
 */
export function readPickupSchedule(body, nowMs) {
  const location = readText(body?.location);
  const room = readText(body?.room);
  if (location.length > MAX_PICKUP_TEXT || room.length > MAX_PICKUP_TEXT) {
    return { error: `Keep the location and room to ${MAX_PICKUP_TEXT} characters each.` };
  }
  if (!Array.isArray(body?.slots)) return { error: "Send the pickup days as a list." };
  if (body.slots.length > MAX_PICKUP_SLOTS) return { error: `Add up to ${MAX_PICKUP_SLOTS} pickup days.` };
  if (body.slots.length > 0 && !location) return { error: "Enter where pickup happens." };

  const today = pacificDate(nowMs);
  const slots = [];
  for (const slot of body.slots) {
    if (!isCalendarDate(slot?.date)) return { error: "Choose a date for every pickup day." };
    if (slot.date < today) return { error: "Pickup days must be today or later." };
    const { startMinute, endMinute } = slot;
    if (!Number.isInteger(startMinute) || !Number.isInteger(endMinute) || startMinute < 0 || endMinute > 1440) {
      return { error: "Choose a start and end time for every pickup day." };
    }
    if (endMinute <= startMinute) return { error: "Each pickup day must end after it starts." };
    slots.push({ date: slot.date, startMinute, endMinute });
  }
  slots.sort(bySlotTime);
  for (let index = 1; index < slots.length; index += 1) {
    const previous = slots[index - 1];
    if (previous.date === slots[index].date && slots[index].startMinute < previous.endMinute) {
      return { error: "Two pickup times on the same day overlap." };
    }
  }
  return { fields: { pickupLocation: location, pickupRoom: room, pickupSlots: slots } };
}

/**
 * @behavior The schedule buyers see: the location and the pickup days from today on, soonest first.
 * @returns {{ location: string, room: string, slots: Array<{ date, startMinute, endMinute }> }}
 */
export function upcomingPickup(settings, nowMs) {
  const today = pacificDate(nowMs);
  const slots = (settings?.pickupSlots ?? [])
    .filter((slot) => slot.date >= today)
    .map(({ date, startMinute, endMinute }) => ({ date, startMinute, endMinute }))
    .sort(bySlotTime);
  return { location: settings?.pickupLocation ?? "", room: settings?.pickupRoom ?? "", slots };
}

export async function findPickupSchedule(models) {
  return models.StoreSettings.findOne(
    { key: "shop" },
    { _id: 0, pickupLocation: 1, pickupRoom: 1, pickupSlots: 1 },
  ).lean();
}

export async function savePickupSchedule(models, fields) {
  await models.StoreSettings.updateOne({ key: "shop" }, { $set: fields }, { upsert: true, runValidators: true });
  return fields;
}
