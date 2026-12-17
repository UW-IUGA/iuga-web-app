import mongoose from 'mongoose';

/* Shop Posts Schema:
    A social media post an officer logged on the shop insights page, so orders can be compared with it.
    refCode: the unique code in the post's tracked link (/shop?from=<refCode>); orders opened through
    that link save it as their referral.
*/
const shopPostsSchema = new mongoose.Schema({
    publishedAt: { type: Date, required: true },
    format: { type: String, enum: ['reel', 'post', 'story', 'other'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    url: { type: String, default: null, maxlength: 300 },
    refCode: { type: String, required: true, unique: true, maxlength: 40 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true }
}, { timestamps: true })

shopPostsSchema.index({ publishedAt: 1, _id: 1 })

export {
    shopPostsSchema as PromotionalPost
};
