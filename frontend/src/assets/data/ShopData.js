import finalsTierOne from "../shop/finals-care-bag-tier-1.webp";
import finalsTierTwo from "../shop/finals-care-bag-tier-2.webp";
import finalsTierOneThumb from "../shop/finals-care-bag-tier-1-thumb.webp";
import finalsTierTwoThumb from "../shop/finals-care-bag-tier-2-thumb.webp";
import infoHoodie from "../shop/info-hoodie.png";
import infoCrewneck from "../shop/info-crewneck.png";
import infoBaseballTee from "../shop/info-baseball-tee.png";
import infoToteBag from "../shop/info-tote-bag.png";

export const shopProducts = [
    {
        sku: "info-hoodie",
        name: "Hoodie",
        image: infoHoodie,
        material: "50/50 cotton/polyester",
    },
    {
        sku: "info-crewneck",
        name: "Crewneck",
        image: infoCrewneck,
        // Light Heather Grey; the supplier's Heather colors are 60/40 rather than the standard 65/35.
        material: "60/40 cotton/polyester",
    },
    {
        sku: "info-baseball-tee",
        name: "Baseball Tee",
        image: infoBaseballTee,
        // Sport Gray/Black; the supplier's Sport Gray colors are 90/10 rather than all cotton.
        material: "90/10 cotton/polyester",
    },
    {
        sku: "info-tote-bag",
        name: "Tote Bag",
        image: infoToteBag,
        material: "60/40 recycled cotton/polyester",
    },
];

// Presentation data only. Checkout always uses the server's catalog and price.
export const finalsCareBags = [
    {
        sku: "finals-care-bag-tier-1",
        name: "Finals Care Bag (Tier 1)",
        image: finalsTierOne,
        cartThumbnail: finalsTierOneThumb,
        previewPriceCents: 600,
        contents: "Celsius, ramen, two tea bags, chips, and a pop-it keychain.",
    },
    {
        sku: "finals-care-bag-tier-2",
        name: "Finals Care Bag (Tier 2)",
        image: finalsTierTwo,
        cartThumbnail: finalsTierTwoThumb,
        previewPriceCents: 1100,
        contents: "Celsius, two ramen packs, two tea bags, two bags of chips, a pop-it keychain, a squishy cube, a Rice Krispies treat, and an eye mask.",
    },
];
