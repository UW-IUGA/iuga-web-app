/*
 * Purpose: Where and when to pick up a shop order, worded like IUGA's pickup posters. Checkout, the order
 *          confirmation, and the admin Schedule preview all show this card, so buyers and officers see the same text.
 * Authentication/Authorization Requirements: None; it shows the schedule it is given.
 * Expected Request Information: pickup { location, room, slots } from GET /api/v1/shop/pickup.
 * Expected Response Information: Renders the card, or a short note when no pickup days are set.
 */

import { hasPickupSchedule, pickupLines } from "../utils/shopPickup";

export default function ShopPickupDetails({ pickup, headingLevel = 2, title = "Pickup" }) {
  const Heading = `h${headingLevel}`;
  if (!hasPickupSchedule(pickup)) {
    return (
      <section className="shopPickupDetails" aria-label={title}>
        <Heading className="shopPickupDetails__title">{title}</Heading>
        <p className="shopPickupDetails__pending">
          Pickup days haven&apos;t been posted yet. They&apos;ll appear here once IUGA sets them.
        </p>
      </section>
    );
  }

  return (
    <section className="shopPickupDetails" aria-label={title}>
      <Heading className="shopPickupDetails__title">{title}</Heading>
      <dl className="shopPickupDetails__facts">
        <div>
          <dt>Location:</dt>
          <dd>
            <span className="shopPickupDetails__place">{pickup.location}</span>
            {pickup.room && <span className="shopPickupDetails__room">{pickup.room}</span>}
          </dd>
        </div>
        <div>
          <dt>When?</dt>
          <dd>
            {pickupLines(pickup.slots).map((line) => (
              <span key={line.days} className="shopPickupDetails__when">
                <span className="shopPickupDetails__place">{line.days}</span>
                <span className="shopPickupDetails__place">{line.hours}</span>
              </span>
            ))}
          </dd>
        </div>
      </dl>
      <p className="shopPickupDetails__note">Bring your Husky Card. We check the name on the order.</p>
    </section>
  );
}
