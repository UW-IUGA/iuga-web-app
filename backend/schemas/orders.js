import mongoose from 'mongoose';

/* Shop Hold Line Schema:
    One product in one size with a quantity, copied from the catalog when the hold is created.
*/
const shopHoldLineSchema = new mongoose.Schema({
    sku: { type: String, required: true },
    name: { type: String, required: true },
    size: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceCents: { type: Number, required: true, min: 0 }
}, { _id: false })

/* Shop Holds Schema:
    A timed, all-or-none reservation of a student's cart lines. Lines count toward
    capacity and the per-student limit while the hold is active.
    status: active | confirmed | cancelled | expired.
*/
const shopHoldsSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    catalogId: { type: String, required: true },
    catalogVersion: { type: String, required: true },
    lines: { type: [shopHoldLineSchema], default: [] },
    status: { type: String, enum: ['active', 'confirmed', 'cancelled', 'expired'], default: 'active', required: true },
    expiresAt: { type: Date, required: true },
    purchaseId: { type: mongoose.Schema.Types.ObjectId, ref: 'ShopPurchases', default: null }
}, { timestamps: true })

shopHoldsSchema.index({ userId: 1, status: 1 })
shopHoldsSchema.index({ status: 1, expiresAt: 1 })

/* Shop Purchase Review Entry Schema:
    One officer change to a purchase: a payment status change (from/to are statuses), a
    follow-up entry (from/to are a follow-up status or "none"; entries saved before follow-up
    statuses existed use "awaiting" for contacted), or an amount received change (from/to are
    whole cents as text, or "none" before any amount was recorded), a pickup entry (from/to are
    not_picked_up or picked_up), or a note: an officer's own
    log entry with a title (its topic) and no from/to. note is the officer's optional reason on a
    payment entry, or optional description on a follow-up or note entry, seen only by order reviewers.
    afterPickup is true on a payment entry that moved a picked-up order away from Paid.
*/
const shopPurchaseReviewEntrySchema = new mongoose.Schema({
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    at: { type: Date, required: true },
    kind: { type: String, enum: ['payment', 'follow_up', 'amount_received', 'pickup', 'note'], required: true },
    from: { type: String, required: function () { return this.kind !== 'note' } },
    to: { type: String, required: function () { return this.kind !== 'note' } },
    title: { type: String, maxlength: 80 },
    note: { type: String, maxlength: 500 },
    afterPickup: { type: Boolean }
}, { _id: false })

/* Shop Purchases Schema:
    An accepted manual Venmo purchase, created when a hold is confirmed. lines and totalCents
    are an immutable snapshot taken at confirmation.
    status: pending | paid | not_paid | refunded.
    Review fields are changed only by officer review. reviewRevision increases with every review
    change so a stale decision is refused. Purchases saved before review existed lack these fields
    and read as revision 0, not awaiting a reply, and no history.
    amountReceivedCents: what the officer saw arrive in Venmo, or null before anything was recorded.
    followUpStatus: where follow-up with the student stands (contacted, will_pay: the student promised
    to pay, says_paid: the student says they already paid), or null with none open.
    awaitingStudentReply is true exactly while a follow-up is open; orders saved before
    followUpStatus existed have only awaitingStudentReply, which reads as contacted.
    pickedUpAt and pickedUpBy: when and by which officer a paid order was handed over at pickup,
    or null while it has not been (or the mark was cleared). Purchases saved before pickup existed read as null.
    referral: the tracked-link code (a shop post's refCode) the shop page was opened with, or null.
    heardFrom: the buyer's answer to "How did you hear about this sale?" (HEARD_FROM in utils/shopInsights.js),
    or null when they skipped it. Purchases saved before either existed read as null.
*/
const shopPurchasesSchema = new mongoose.Schema({
    holdId: { type: mongoose.Schema.Types.ObjectId, ref: 'ShopHolds', required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    catalogId: { type: String, required: true },
    catalogVersion: { type: String, required: true },
    venmoUsername: { type: String, required: true, trim: true },
    lines: { type: [shopHoldLineSchema], required: true },
    totalCents: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'paid', 'not_paid', 'refunded'], default: 'pending', required: true },
    confirmedAt: { type: Date, required: true },
    reviewRevision: { type: Number, default: 0, min: 0 },
    amountReceivedCents: { type: Number, default: null, min: 0 },
    awaitingStudentReply: { type: Boolean, default: false },
    followUpStatus: { type: String, enum: ['contacted', 'will_pay', 'says_paid', null], default: null },
    followUpUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    followUpUpdatedAt: { type: Date, default: null },
    pickedUpAt: { type: Date, default: null },
    pickedUpBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    reviewHistory: { type: [shopPurchaseReviewEntrySchema], default: [] },
    referral: { type: String, default: null, maxlength: 40 },
    heardFrom: { type: String, enum: ['instagram', 'discord', 'friend', 'class', 'email', 'other', null], default: null }
}, { timestamps: true })

shopPurchasesSchema.index({ userId: 1 })
shopPurchasesSchema.index({ status: 1, confirmedAt: 1 })
// Officer review lists oldest first, with _id breaking ties, within one status or across all.
shopPurchasesSchema.index({ status: 1, confirmedAt: 1, _id: 1 })
shopPurchasesSchema.index({ confirmedAt: 1, _id: 1 })
// Shop insights count the orders that came through each post's tracked link.
shopPurchasesSchema.index({ referral: 1 })

export {
    shopHoldLineSchema as LineItem,
    shopHoldsSchema as InventoryHold,
    shopPurchaseReviewEntrySchema as OrderHistoryEntry,
    shopPurchasesSchema as Order
};
