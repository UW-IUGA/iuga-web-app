import mongoose from 'mongoose';

/* Users Schema:
    Basic information when a user signs up.
*/
export const User = new mongoose.Schema({
    name: {
        first: String,
        last: String,
        display: String
    },
    email: String,
    // Left out of query results (and populated user records) unless a query selects them with "+contact.field".
    contact: {
        venmo: { type: String, trim: true, default: null, select: false },
        phone: { type: String, trim: true, default: null, select: false }
    }
})

// Sign-in finds the user by email, so each email belongs to one user.
User.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } })

/* Committees Schema:
    Members with officer access are role assignments that point at the committee.
*/
export const Committee = new mongoose.Schema({
    cmeName: { type: String, required: true },
    cmeDescription: { type: String, required: true },
    cmeYear: { type: Number, required: true }
})
