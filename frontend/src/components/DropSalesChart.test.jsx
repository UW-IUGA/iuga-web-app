import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import DropSalesChart, { dateTickIndexes } from "./DropSalesChart";

function renderChart() {
  render(
    <DropSalesChart
      daily={[
        { date: "2030-03-01", orders: 1 },
        { date: "2030-03-02", orders: 4 },
        { date: "2030-03-03", orders: 0 },
      ]}
      posts={[{ id: "post-1", day: "2030-03-01", title: "Hoodie reel" }]}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DropSalesChart", () => {
  it("adds orders up from the day the drop opened, with posts on their day", () => {
    renderChart();
    const table = screen.getByRole("table", { name: "Orders since opening" });
    const rows = within(table).getAllByRole("row").slice(1).map((row) =>
      within(row).getAllByRole("cell").map((cell) => cell.textContent),
    );
    expect(rows).toEqual([
      ["Mar 1", "1", "1", "Post 1"],
      ["Mar 2", "4", "5", ""],
      ["Mar 3", "0", "5", ""],
    ]);
  });

  it("reads a day out when the officer points at it or moves there with the arrow keys", () => {
    // jsdom has no PointerEvent; a MouseEvent carries the same clientX.
    vi.stubGlobal("PointerEvent", window.PointerEvent ?? MouseEvent);
    renderChart();
    const chart = screen.getByRole("group", { name: /Orders since opening/ });
    chart.getBoundingClientRect = () => ({ left: 0, width: 300, top: 0, height: 260, right: 300, bottom: 260 });
    const reading = () => within(chart).queryByRole("status");

    fireEvent.pointerMove(chart, { clientX: 150 });
    expect(reading()).toHaveTextContent("Mar 25 orders so far4 that day");
    fireEvent.pointerLeave(chart);
    expect(reading()).toBeEmptyDOMElement();

    fireEvent.keyDown(chart, { key: "Home" });
    expect(reading()).toHaveTextContent("Mar 11 order so far1 that dayPost 1: Hoodie reel");
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    fireEvent.keyDown(chart, { key: "ArrowRight" });
    expect(reading()).toHaveTextContent("Mar 35 orders so far0 that day");
    fireEvent.keyDown(chart, { key: "Escape" });
    expect(reading()).toBeEmptyDOMElement();
  });
});

describe("dateTickIndexes", () => {
  it.each([
    [1, [0]],
    [5, [0, 1, 2, 3, 4]],
    [14, [0, 2, 4, 6, 8, 10, 12]],
    [50, [0, 14, 28, 42]],
  ])("labels %i days at an even interval from opening day", (count, indexes) => {
    expect(dateTickIndexes(count)).toEqual(indexes);
  });
});
