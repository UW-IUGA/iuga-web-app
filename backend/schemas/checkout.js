import mongoose from 'mongoose';

/* Shop Limit Default Schema:
    The per-student limit for every product that has no shopProductLimits document. One document, key
    "default". A missing document means the code default (DEFAULT_PER_STUDENT_LIMIT in backend shopHolds.js).
*/
const shopLimitDefaultSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, default: "default" },
    perStudentLimit: { type: Number, required: true, min: 1 }
}, { timestamps: true })

/* Shop Settings Schema:
    Switches an officer can change in the database without a deploy. One document, key "shop".
    newCheckoutsPaused: true stops new holds from starting; holds that already exist can still be
    confirmed. maintenanceAt: an announced maintenance time. Until then checkout works and holds end
    no later than that time; from then on new holds stop, as if paused. null means none is planned.
    pickupLocation, pickupRoom and pickupSlots: where and when buyers pick up orders, set by officers on
    the admin Schedule page and shown at checkout. A slot's date is a Pacific calendar day (YYYY-MM-DD);
    startMinute and endMinute are minutes after Pacific midnight.
    A missing document means checkout is not paused, no maintenance is planned, and no pickup is set.
*/
const shopPickupSlotSchema = new mongoose.Schema({
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    startMinute: { type: Number, required: true, min: 0, max: 1439 },
    endMinute: { type: Number, required: true, min: 1, max: 1440 }
}, { _id: false })

const shopSettingsSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, default: "shop" },
    newCheckoutsPaused: { type: Boolean, required: true, default: false },
    maintenanceAt: { type: Date, default: null },
    pickupLocation: { type: String, default: "", maxlength: 80 },
    pickupRoom: { type: String, default: "", maxlength: 80 },
    pickupSlots: { type: [shopPickupSlotSchema], default: [] }
}, { timestamps: true })

export {
    shopLimitDefaultSchema as DefaultProductLimit,
    shopPickupSlotSchema as PickupSlot,
    shopSettingsSchema as StoreSettings
};
