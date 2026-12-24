/*
Purpose: List what one drop sold, most first, with how many of each size.
Authentication/Authorization Requirements: N/A (the page that renders it checks access)
Expected Request Information: products: [{ sku, name, units, sizes: [{ size, units }] }], most units first, not empty.
Expected Response Information: A list with a bar, a count, and the sizes for each product.
*/

const ONLY_SIZE = "One Size";

export default function DropProducts({ products }) {
  const mostUnits = products[0].units;
  return (
    <ul className="shopInsights__heard" aria-label="What sold">
      {products.map(({ sku, name, units, sizes }) => (
        <li key={sku}>
          <span className="shopInsights__heardLabel">{name}</span>
          <span className="shopInsights__heardTrack" aria-hidden="true">
            <span style={{ width: `${(units / mostUnits) * 100}%` }} />
          </span>
          <span className="shopInsights__heardCount">{units}</span>
          {sizes.some(({ size }) => size !== ONLY_SIZE) && (
            <span className="shopInsights__sizes">{sizes.map((sold) => `${sold.size} ${sold.units}`).join(", ")}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
