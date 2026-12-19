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

const Recruitment = new mongoose.Schema({
    formUrl: { type: String, required: true },
    closesAt: { type: Date, required: true }
}, { _id: false })

/* Committees Schema:
    Members with officer access are role assignments that point at the committee.
    recruitment is the committee's application campaign, or null when it has none.
*/
export const Committee = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    desc: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    recruitment: { type: Recruitment, default: null }
})

// Recruitment and the site look committees up by name, so each name belongs to one committee.
Committee.index({ name: 1 }, { unique: true })
