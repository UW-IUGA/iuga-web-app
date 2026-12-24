import { render, screen } from "@testing-library/react";
import DropProducts from "./DropProducts";

it("lists what sold, with sizes except where there is only one to choose", () => {
  render(
    <DropProducts
      products={[
        { sku: "hoodie", name: "Hoodie", units: 6, sizes: [{ size: "M", units: 5 }, { size: "L", units: 1 }] },
        { sku: "tee", name: "Baseball Tee", units: 3, sizes: [{ size: "S", units: 3 }] },
        { sku: "tote", name: "Tote Bag", units: 2, sizes: [{ size: "One Size", units: 2 }] },
      ]}
    />,
  );
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Hoodie6M 5, L 1", "Baseball Tee3S 3", "Tote Bag2"]);
});
