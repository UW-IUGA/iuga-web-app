import mongoose from 'mongoose';

/* Users Schema:
    Basic information when a user signs up.
*/
export const User = new mongoose.Schema({
    uFirstName: String,
    uLastName: String,
    uDisplayName: String,
    uEmail: String,
    uNetId: { type: String, sparse: true, unique: true },
    // Left out of query results (and populated user records) unless a query selects them with "+field".
    uVenmoUsername: { type: String, trim: true, default: null, select: false },
    uPhoneNumber: { type: String, trim: true, default: null, select: false }
})

/* Committees Schema:
    Members with officer access are role assignments that point at the committee.
*/
export const Committee = new mongoose.Schema({
    cmeName: { type: String, required: true },
    cmeDescription: { type: String, required: true },
    cmeYear: { type: Number, required: true }
})
