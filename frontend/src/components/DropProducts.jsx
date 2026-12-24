/*
Purpose: List what one drop sold, most first, with how many of each size lined up in the same columns.
Authentication/Authorization Requirements: N/A (the page that renders it checks access)
Expected Request Information: products: [{ sku, name, units, sizes: [{ size, units }] }], most units first, not empty.
Expected Response Information: A list with a bar, a count, and a box for each size, except where a product has only one.
*/

const ONLY_SIZE = "One Size";
// Mirrors SIZE_ORDER in backend/routes/api/v1/utils/shopInsights.js.
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "2XL"];

// Every size the drop sold in, smallest first, with any size outside the usual run at the end.
function sizeColumns(products) {
  const sold = new Set(products.flatMap(({ sizes }) => sizes.map(({ size }) => size)));
  sold.delete(ONLY_SIZE);
  return [
    ...SIZE_ORDER.filter((size) => sold.has(size)),
    ...[...sold].filter((size) => !SIZE_ORDER.includes(size)).sort(),
  ];
}

function SizeCounts({ columns, sizes }) {
  const soldBySize = new Map(sizes.map(({ size, units }) => [size, units]));
  return (
    <dl className="shopInsights__sizes" style={{ "--size-columns": columns.length }}>
      {columns.map((size) => {
        const units = soldBySize.get(size) ?? 0;
        return (
          <div key={size} className={units === 0 ? "shopInsights__size--none" : undefined}>
            <dt>{size}</dt>
            <dd>{units}</dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function DropProducts({ products }) {
  const mostUnits = products[0].units;
  const columns = sizeColumns(products);
  return (
    <ul className="shopInsights__heard shopInsights__products" aria-label="What sold">
      {products.map(({ sku, name, units, sizes }) => (
        <li key={sku}>
          <span className="shopInsights__heardLabel">{name}</span>
          <span className="shopInsights__heardTrack" aria-hidden="true">
            <span style={{ width: `${(units / mostUnits) * 100}%` }} />
          </span>
          <span className="shopInsights__heardCount">{units}</span>
          {sizes.some(({ size }) => size !== ONLY_SIZE) && <SizeCounts columns={columns} sizes={sizes} />}
        </li>
      ))}
    </ul>
  );
}
