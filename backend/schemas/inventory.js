import mongoose from 'mongoose';

/* Shop Capacity Schema:
    Units of one product reserved or purchased for one drop. Keyed by the drop (catalogId), not
    the catalog version, so the count carries over when the catalog is edited during a drop.
    Changed only with conditional updates inside a transaction, so reservedUnits cannot pass the drop cap.
*/
const shopCapacitySchema = new mongoose.Schema({
    catalogId: { type: String, required: true },
    sku: { type: String, required: true },
    reservedUnits: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true })

shopCapacitySchema.index({ catalogId: 1, sku: 1 }, { unique: true })

/* Shop Student Units Schema:
    Units of one product a student holds or has purchased across the shop catalog. Not keyed by
    drop, because the per-student limit applies across all drops. Changed with conditional updates.
*/
const shopStudentUnitsSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    sku: { type: String, required: true },
    units: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true })

shopStudentUnitsSchema.index({ userId: 1, sku: 1 }, { unique: true })

/* One shared write per student's checkout makes concurrent hold creation retry,
   even when their carts contain different products. _id is the student's user id.
*/
const shopStudentCheckoutsSchema = new mongoose.Schema({
    _id: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    revision: { type: Number, required: true, default: 0 }
})

/* Shop Product Limits Schema:
    Per-student limit for one product, keyed by SKU and shared across all drops. A product without a
    document uses the default in shop limit defaults (ShopLimitDefault). Every write must set
    perStudentLimit explicitly.
*/
const shopProductLimitsSchema = new mongoose.Schema({
    sku: { type: String, required: true, unique: true },
    perStudentLimit: { type: Number, required: true, min: 1 }
}, { timestamps: true })

export {
    shopCapacitySchema as DropInventory,
    shopStudentUnitsSchema as UserProductCount,
    shopStudentCheckoutsSchema as CheckoutRevision,
    shopProductLimitsSchema as ProductLimit
};
