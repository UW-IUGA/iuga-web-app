/*
Purpose: What the merch viewer knows about each garment, by product SKU: where its front and back sit in the
         product photo, and how to draw it in 3D.
*/
import crewneckBack from "../../assets/shop/models/crewneck-back.webp";
import crewneckFront from "../../assets/shop/models/crewneck-front.webp";
import crewneckShape from "../../assets/shop/models/crewneck.glb?url";
import hoodieBack from "../../assets/shop/models/hoodie-back.webp";
import hoodieFront from "../../assets/shop/models/hoodie-front.webp";
import hoodieShape from "../../assets/shop/models/hoodie.glb?url";
import teeBack from "../../assets/shop/models/tee-back.webp";
import teeFront from "../../assets/shop/models/tee-front.webp";
import teeShape from "../../assets/shop/models/tee.glb?url";
import toteFront from "../../assets/shop/models/tote-front.webp";
import toteShape from "../../assets/shop/models/tote.glb?url";

/*
`views` gives each side's place in the product photo, in photo pixels. A garment with no `back` view cannot be turned.

`model.front` and `model.back` say where the shape lands on each cutout, in cutout pixels: its centre line, its top,
and how many pixels its full height covers across and down.
- slim: scales width, height, and depth
- neck: half width and depth of the neck opening, in model units
- hood: half width, half height, and middle of the hood opening, in model units
- backBand: height of the collar band drawn on the back, in model units
- lift: brightens dark cloth
- sheen, knit, relief: how strongly the fuzz, the cloth texture, and the folds show
*/
export const garments = {
    "info-hoodie": {
        views: {
            front: { x: 173, y: 31, w: 742, h: 656, alt: "Black hoodie, front, with a white iSchool logo on the chest" },
            back: { x: 174, y: 702, w: 733, h: 614, alt: "Black hoodie, back, with Information School, University of Washington across the shoulders" },
        },
        model: {
            url: hoodieShape,
            slim: [0.93, 1, 0.74],
            lift: 1.6,
            sheen: 0.045,
            knit: 0.9,
            relief: 0.85,
            hood: [0.33, 0.25, 0.75],
            front: { url: hoodieFront, x: 395, y: 26, w: 651, h: 651 },
            back: { url: hoodieBack, x: 390.5, y: 28, w: 644, h: 606 },
        },
    },
    "info-crewneck": {
        views: {
            front: { x: 29, y: 409, w: 516, h: 553, alt: "Light grey crewneck, front, with a purple W on the chest" },
            back: { x: 546, y: 409, w: 513, h: 551, alt: "Light grey crewneck, back, with a purple iSchool logo and Information School, University of Washington" },
        },
        model: {
            url: crewneckShape,
            slim: [0.97, 1, 0.85],
            neck: [0.207, 0.213],
            knit: 0.5,
            relief: 0.75,
            front: { url: crewneckFront, x: 282, y: 24, w: 552, h: 552 },
            back: { url: crewneckBack, x: 280.5, y: 24, w: 551, h: 551 },
        },
    },
    "info-baseball-tee": {
        views: {
            front: { x: 19, y: 335, w: 509, h: 657, alt: "Grey baseball tee with black sleeves, front, with a black iSchool logo on the chest" },
            back: { x: 540, y: 330, w: 514, h: 659, alt: "Grey baseball tee with black sleeves, back, with Information School, University of Washington across the shoulders" },
        },
        model: {
            url: teeShape,
            slim: [1, 1, 0.8],
            neck: [0.2, 0.166],
            backBand: 0.042,
            sheen: 0.01,
            knit: 0.4,
            relief: 0.75,
            front: { url: teeFront, x: 278.5, y: 24, w: 654, h: 654 },
            back: { url: teeBack, x: 281, y: 24, w: 659, h: 659 },
        },
    },
    "info-tote-bag": {
        views: {
            front: { x: 128, y: 201, w: 830, h: 934, alt: "Canvas tote with navy straps and base, with a purple iSchool logo and Information School, University of Washington" },
        },
        model: {
            url: toteShape,
            slim: [1, 1, 1],
            knit: 0.1,
            relief: 0.3,
            front: { url: toteFront, x: 439, y: 24, w: 926, h: 926 },
            back: { url: toteFront, x: 439, y: 24, w: 926, h: 926 },
        },
    },
};
