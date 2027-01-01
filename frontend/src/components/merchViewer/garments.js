/*
Purpose: What the merch viewer knows about each garment, by product SKU: where its front and back sit in the
         product photo.
*/

// Each view is a side's place in the product photo, in photo pixels. A garment with no `back` view cannot be turned.
export const garments = {
    "info-hoodie": {
        views: {
            front: { x: 173, y: 31, w: 742, h: 656, alt: "Black hoodie, front, with a white iSchool logo on the chest" },
            back: { x: 174, y: 702, w: 733, h: 614, alt: "Black hoodie, back, with Information School, University of Washington across the shoulders" },
        },
    },
    "info-crewneck": {
        views: {
            front: { x: 29, y: 409, w: 516, h: 553, alt: "Light grey crewneck, front, with a purple W on the chest" },
            back: { x: 546, y: 409, w: 513, h: 551, alt: "Light grey crewneck, back, with a purple iSchool logo and Information School, University of Washington" },
        },
    },
    "info-baseball-tee": {
        views: {
            front: { x: 19, y: 335, w: 509, h: 657, alt: "Grey baseball tee with black sleeves, front, with a black iSchool logo on the chest" },
            back: { x: 540, y: 330, w: 514, h: 659, alt: "Grey baseball tee with black sleeves, back, with Information School, University of Washington across the shoulders" },
        },
    },
    "info-tote-bag": {
        views: {
            front: { x: 128, y: 201, w: 830, h: 934, alt: "Canvas tote with navy straps and base, with a purple iSchool logo and Information School, University of Washington" },
        },
    },
};
