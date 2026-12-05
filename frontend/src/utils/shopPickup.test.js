import { formatPickupDay, formatPickupHours, pickupLines, timeInputToMinute } from "./shopPickup";

const NOON = 720;
const FOUR_PM = 960;

describe("pickup wording", () => {
  it("words days and hours like the pickup poster", () => {
    expect(formatPickupDay("2026-12-07")).toBe("MON, 12/7");
    expect(formatPickupHours(NOON, FOUR_PM)).toBe("12–4PM");
    expect(formatPickupHours(600, 870)).toBe("10AM–2:30PM");
  });

  it("joins days that share hours into one line", () => {
    expect(
      pickupLines([
        { date: "2026-12-07", startMinute: NOON, endMinute: FOUR_PM },
        { date: "2026-12-10", startMinute: NOON, endMinute: FOUR_PM },
        { date: "2026-12-11", startMinute: 600, endMinute: NOON },
      ]),
    ).toEqual([
      { days: "MON, 12/7 & THU, 12/10", hours: "12–4PM" },
      { days: "FRI, 12/11", hours: "10AM–12PM" },
    ]);
  });

  it("reads time inputs and treats an empty one as missing", () => {
    expect(timeInputToMinute("16:00")).toBe(FOUR_PM);
    expect(timeInputToMinute("")).toBeNull();
  });
});
