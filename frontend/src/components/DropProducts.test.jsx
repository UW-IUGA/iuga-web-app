import { render, screen, within } from "@testing-library/react";
import DropProducts from "./DropProducts";

const sizes = (sold) => Object.entries(sold).map(([size, units]) => ({ size, units }));

function sizeCounts(productName) {
  const product = screen.getByText(productName).closest("li");
  const labels = within(product).queryAllByRole("term").map((term) => term.textContent);
  const counts = within(product).queryAllByRole("definition").map((definition) => definition.textContent);
  return labels.map((label, index) => `${label} ${counts[index]}`);
}

it("lines up the same sizes under every product, with 0 where one sold none", () => {
  render(
    <DropProducts
      products={[
        { sku: "hoodie", name: "Hoodie", units: 6, sizes: sizes({ M: 5, "2XL": 1 }) },
        { sku: "tee", name: "Baseball Tee", units: 3, sizes: sizes({ S: 3 }) },
        { sku: "cap", name: "Cap", units: 2, sizes: sizes({ M: 1, Youth: 1 }) },
      ]}
    />,
  );
  expect(sizeCounts("Hoodie")).toEqual(["S 0", "M 5", "2XL 1", "Youth 0"]);
  expect(sizeCounts("Baseball Tee")).toEqual(["S 3", "M 0", "2XL 0", "Youth 0"]);
  expect(sizeCounts("Cap")).toEqual(["S 0", "M 1", "2XL 0", "Youth 1"]);
});

it("leaves sizes out for a product that comes in only one", () => {
  render(
    <DropProducts
      products={[
        { sku: "hoodie", name: "Hoodie", units: 6, sizes: sizes({ M: 6 }) },
        { sku: "tote", name: "Tote Bag", units: 2, sizes: sizes({ "One Size": 2 }) },
      ]}
    />,
  );
  expect(sizeCounts("Hoodie")).toEqual(["M 6"]);
  expect(sizeCounts("Tote Bag")).toEqual([]);
  expect(screen.getByText("Tote Bag").closest("li")).toHaveTextContent("2");
});
