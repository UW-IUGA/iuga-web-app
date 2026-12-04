/*
Purpose: The shop's product mockups on rotation, with a progress bar per slide,
         for the Merch preview on the homepage. It fills the preview card, with
         the destination's copy over the bottom of the image.

`playing` pauses the rotation while the preview is hidden. Hovering also pauses
it, and visitors who prefer reduced motion see the first product without rotation.
*/

import { Link } from "react-router-dom";
import { shopProducts } from "../assets/data/ShopData";
import useAutoAdvance from "../hooks/useAutoAdvance";
import ProgressSteps from "./ProgressSteps";

const SLIDE_MS = 2600;

export default function MerchCarousel({ playing, label, detail, cta, to }) {
  const { index, running, autoplay, holdProps } = useAutoAdvance(
    shopProducts.length,
    { intervalMs: SLIDE_MS, playing, holdOnFocus: false },
  );

  return (
    <div className="homeMerchCarousel" {...holdProps}>
      {shopProducts.map((item, i) => (
        <img
          key={item.sku}
          className={i === index ? "isActive" : undefined}
          src={item.image}
          alt=""
          decoding="async"
        />
      ))}
      <div className="homeMerchCaption">
        <span className="homeMerchEyebrow">{label}</span>
        <span className="homeMerchNames">
          {shopProducts.map((item, i) => (
            <span
              key={item.sku}
              className={i === index ? "isActive" : undefined}
            >
              {item.name}
            </span>
          ))}
        </span>
        <p>{detail}</p>
        <div className="homeMerchFooter">
          <Link className="homePrimaryLink" to={to} tabIndex={-1}>
            {cta}
          </Link>
          <ProgressSteps
            className="homeMerchSteps"
            count={shopProducts.length}
            index={index}
            durationMs={SLIDE_MS}
            running={running}
            animated={autoplay}
          />
        </div>
      </div>
    </div>
  );
}
