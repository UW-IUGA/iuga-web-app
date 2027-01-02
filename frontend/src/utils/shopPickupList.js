function plainText(text) {
  return String(text).normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

// The words an order sorts under: last name then first name, or the reverse when sorting by first name.
function sortWords(order, sortBy) {
  const first = order.buyer?.firstName ?? "";
  const last = order.buyer?.lastName ?? "";
  return plainText(
    sortBy === "first" ? `${first} ${last}` : `${last} ${first}`,
  );
}

// The letter heading an order sits under: the first letter of its sort name, or "#" for an account that is gone
// or a name that has no letter.
function letterOf(order, sortBy) {
  if (!order.buyer) return "#";
  const letter = sortWords(order, sortBy).charAt(0).toUpperCase();
  return /^[A-Z]$/.test(letter) ? letter : "#";
}

// Letters first, then "#". Within a letter, by name; "#" orders sort by Venmo username.
function compareOrders(a, b, sortBy) {
  const letterA = letterOf(a, sortBy);
  const letterB = letterOf(b, sortBy);
  if (letterA !== letterB) {
    if (letterA === "#") return 1;
    if (letterB === "#") return -1;
    return letterA.localeCompare(letterB);
  }
  const byName =
    letterA === "#"
      ? 0
      : sortWords(a, sortBy).localeCompare(sortWords(b, sortBy), "en", {
          sensitivity: "base",
        });
  return (
    byName ||
    plainText(a.venmoUsername).localeCompare(plainText(b.venmoUsername), "en", {
      sensitivity: "base",
    }) ||
    a.id.localeCompare(b.id)
  );
}

// The orders in the order the list shows them. A confirmation holds the order it was shown in, so the next tap lands
// where the officer expects: orders picked up by someone else drop out, and newly ready orders wait. The hold ends
// when the officer types, changes the sort, dismisses the confirmation, or marks another order. A pinned order (one
// an officer just tried to hand over) shows its latest copy in its place.
function listedOrders({ orders, pinned, heldIds, sortBy }) {
  const current = orders.map((order) =>
    pinned && order.id === pinned.id ? pinned : order,
  );
  if (pinned && !current.some((order) => order.id === pinned.id))
    current.push(pinned);
  if (!heldIds) return current.sort((a, b) => compareOrders(a, b, sortBy));
  const byId = new Map(current.map((order) => [order.id, order]));
  return heldIds.map((id) => byId.get(id)).filter(Boolean);
}

// The rail and handoff snapshot must describe exactly the rows on the ready board.
export function pickupReadyList({ orders, pinned, heldIds, sortBy }) {
  const shown = orders === null ? [] : listedOrders({ orders, pinned, heldIds, sortBy });
  const groups = [];
  const displayedIds = [];
  const letters = new Set();
  for (const order of shown) {
    const letter = letterOf(order, sortBy);
    const last = groups.at(-1);
    if (last && last.letter === letter) last.orders.push(order);
    else groups.push({ letter, orders: [order] });
    displayedIds.push(order.id);
    letters.add(letter);
  }
  return { groups, displayedIds, letters };
}

export function pickupSearchResults({ orders, pinned, sortBy }) {
  return listedOrders({ orders, pinned, heldIds: null, sortBy });
}
