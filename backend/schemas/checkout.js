import mongoose from 'mongoose';

/* Pickup slot:
    One pickup window. date is a Pacific calendar day (YYYY-MM-DD); startMinute and endMinute are minutes
    after Pacific midnight.
*/
export const PickupSlot = new mongoose.Schema({
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    startMinute: { type: Number, required: true, min: 0, max: 1439 },
    endMinute: { type: Number, required: true, min: 1, max: 1440 }
}, { _id: false })

/* Store settings:
    The shop's switches, in one document with key "shop". Officers change them without a deploy.
    checkout.paused: true stops new holds from starting; holds that already exist can still be confirmed.
    checkout.pausesAt: an announced pause. Until then checkout works and new holds end no later than that
    time; from then on new holds stop, as if paused. null means none is planned.
    pickup: where and when buyers collect orders, set on the admin Schedule page and shown at checkout.
    limits.defaultPerStudent: the most units of one product a student may hold or buy, for every product
    without its own limit. null means the code default (DEFAULT_PER_STUDENT_LIMIT in shopHolds.js).
    limits.bySku: a product's own limit, keyed by SKU, shared across all drops.
    A missing document means checkout is not paused, no pause is planned, no pickup is set, and every
    product uses the code default.
*/
export const StoreSettings = new mongoose.Schema({
    key: { type: String, required: true, unique: true, default: "shop" },
    checkout: {
        paused: { type: Boolean, required: true, default: false },
        pausesAt: { type: Date, default: null }
    },
    pickup: {
        location: { type: String, default: "", maxlength: 80 },
        room: { type: String, default: "", maxlength: 80 },
        slots: { type: [PickupSlot], default: [] }
    },
    limits: {
        defaultPerStudent: { type: Number, default: null, min: 1 },
        bySku: { type: Map, of: { type: Number, min: 1 }, default: {} }
    }
}, { timestamps: true })
