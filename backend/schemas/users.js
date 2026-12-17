import mongoose from 'mongoose';

/* Feedback Schema:
    Saving information submitted via the feedback form.
*/
const feedbackSchema = new mongoose.Schema({
    fUID: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    fType: { type: String, default: "General" },
    fTopic: { type: String, required: true },
    fDescription: { type: String, required: true },
    fRating: Number
})

/* Users Schema:
    Basic information when a user signs up
    Default user account type is Member, unless otherwise noted.
*/
const usersSchema = new mongoose.Schema({
    uId: Number,
    // uPic: {
    //     data: Buffer,
    //     contentType: String
    // },
    uFirstName: String,
    uLastName: String,
    uDisplayName: String,
    uEmail: String,
    uNetId: { type: String, sparse: true, unique: true },
    // uBio: String,
    // uMajor: {type:String, default: ""},
    // A label only; it grants no access. Officer permissions come from role assignments.
    uType: { type: String, default: "Member" },
    uPrivate: { type: Boolean, default: false },
    // Left out of query results (and populated user records) unless a query selects them with "+field".
    uVenmoUsername: { type: String, trim: true, default: null, select: false },
    uPhoneNumber: { type: String, trim: true, default: null, select: false }
})

/* Officers Schema:
    ofUID refers to the officer's user id.
*/
const officersSchema = new mongoose.Schema({
    offTitle: { type: String, required: true },
    offDescription: { type: String, required: true },
    offTermYear: Number,
    offUID: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    offPic: {
        data: Buffer,
        contentType: String
    },
    offSocials: [{
        platform: String,
        link: String
    }]
})

/* Committees Schema:
    The cmeMembers field will be an array of userID along with their chosen committee pic.
*/
const committeesSchema = new mongoose.Schema({
    cmeName: { type: String, required: true },
    cmeDescription: { type: String, required: true },
    cmeYear: { type: Number, required: true },
    cmeMembers: [{
        cmeUID: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
        memberPic: {
            data: Buffer,
            contentType: String
        }
    }]
})

/* Organization Schema:
    For storing both org logo and name.
*/
const organizationSchema = new mongoose.Schema({
    orgName: { type: String, required: true },
    orgPic: {
        data: Buffer,
        contentType: String
    }
})

export {
    feedbackSchema as Feedback,
    usersSchema as User,
    officersSchema,
    committeesSchema as Committee,
    organizationSchema
};
