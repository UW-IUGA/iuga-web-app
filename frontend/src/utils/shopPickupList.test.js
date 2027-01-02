import { describe, expect, it } from "vitest";
import { pickupReadyList, pickupSearchResults } from "./shopPickupList";

function order(id, firstName, lastName, venmoUsername = id) {
  return { id, buyer: firstName ? { firstName, lastName } : null, venmoUsername };
}

describe("Pickup ready list", () => {
  it("sorts by the chosen name, groups accented names, and puts missing names last", () => {
    const orders = [
      order("unknown-b", null, null, "z-venmo"),
      order("z", "Avery", "Zhang"),
      order("e", "Morgan", "Évans"),
      order("unknown-a", null, null, "a-venmo"),
    ];
    const last = pickupReadyList({ orders, sortBy: "last" });
    expect(last.groups.map(({ letter }) => letter)).toEqual(["E", "Z", "#"]);
    expect(last.letters).toEqual(new Set(["E", "Z", "#"]));
    expect(last.displayedIds).toEqual(["e", "z", "unknown-a", "unknown-b"]);
    expect(last.groups[2].orders).toEqual([orders[3], orders[0]]);
    const first = pickupReadyList({ orders, sortBy: "first" });
    expect(first.displayedIds).toEqual(["z", "e", "unknown-a", "unknown-b"]);
  });

  it("keeps held rows in place, shows the pinned update, and waits to add new rows", () => {
    const pinned = { ...order("pin", "Avery", "Evans"), status: "picked_up" };
    const visible = order("stay", "Jamie", "Zhang");
    const newOrder = order("new", "Maya", "Bell");
    const held = pickupReadyList({
      orders: [newOrder, visible],
      pinned,
      heldIds: ["stay", "gone", "pin"],
      sortBy: "last",
    });
    expect(held.displayedIds).toEqual(["stay", "pin"]);
    expect(held.groups).toEqual([
      { letter: "Z", orders: [visible] },
      { letter: "E", orders: [pinned] },
    ]);
    const released = pickupReadyList({
      orders: [newOrder, visible, order("pin", "Avery", "Evans")],
      pinned,
      sortBy: "last",
    });
    expect(released.displayedIds).toEqual(["new", "pin", "stay"]);
    expect(released.groups[1].orders).toEqual([pinned]);
  });

  it("does not show a pinned order before the board loads", () => {
    expect(
      pickupReadyList({ orders: null, pinned: order("pin", "Avery", "Evans"), sortBy: "last" }),
    ).toEqual({ groups: [], displayedIds: [], letters: new Set() });
  });
});

describe("Pickup search results", () => {
  it("sorts all matching statuses and shows the pinned confirmation without a held list", () => {
    const first = { ...order("first", "Maya", "Bell"), status: "refunded" };
    const pinned = { ...order("pin", "Avery", "Evans"), status: "picked_up" };
    expect(pickupSearchResults({ orders: [first], pinned, sortBy: "last" })).toEqual([first, pinned]);
  });
});
