import mongoose from 'mongoose';

/* Drop inventory:
    Units of one product reserved or purchased for one drop. Keyed by the drop (catalogId), not
    the catalog version, so the count carries over when the catalog is edited during a drop.
    Changed only with conditional updates inside a transaction, so reservedUnits cannot pass the drop cap.
*/
export const DropInventory = new mongoose.Schema({
    catalogId: { type: String, required: true },
    sku: { type: String, required: true },
    reservedUnits: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true })

DropInventory.index({ catalogId: 1, sku: 1 }, { unique: true })

/* User product count:
    Units of one product a student holds or has purchased across the shop catalog. Not keyed by
    drop, because the per-student limit applies across all drops. Changed with conditional updates.
*/
export const UserProductCount = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    sku: { type: String, required: true },
    units: { type: Number, required: true, default: 0, min: 0 }
}, { timestamps: true })

UserProductCount.index({ userId: 1, sku: 1 }, { unique: true })

/* One shared write per student's checkout makes concurrent hold creation retry,
   even when their carts contain different products. _id is the student's user id.
*/
export const CheckoutRevision = new mongoose.Schema({
    _id: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    revision: { type: Number, required: true, default: 0 }
})

/* Product limit:
    Per-student limit for one product, keyed by SKU and shared across all drops. A product without a
    document uses the default in shop limit defaults (ShopLimitDefault). Every write must set
    perStudentLimit explicitly.
*/
export const ProductLimit = new mongoose.Schema({
    sku: { type: String, required: true, unique: true },
    perStudentLimit: { type: Number, required: true, min: 1 }
}, { timestamps: true })
