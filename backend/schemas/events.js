import mongoose from 'mongoose';

/* Event Host Schema:
    Snapshot of the person hosting an event, copied from the event request through
    approval. name fits any host; userId links an IUGA member when one exists.
*/
const eventHostSchema = new mongoose.Schema({
    name: { type: String, trim: true, maxlength: 120, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null }
}, { _id: false })

/* Events Schema:
    image fields such as ePics are handled by Multer.
*/
const eventsSchema = new mongoose.Schema({
    eName: { type: String, required: true },
    eOrganizers: { type: String, required: true },
    eStartDate: { type: Date, required: true },
    eEndDate: Date,
    eAltLink: {
        title: { type: String, required: false },
        url: { type: String, required: false }
    },
    eLocation: { type: String, required: true },
    eDescription: { type: String, required: true },
    eThumbnailPath: String,
    eLabels: [String],
    eParticipants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Participants' }],
    eShowParticipants: { type: Boolean, default: false },
    eRsvpEnabled: { type: Boolean, default: true },
    rsvpQuestions: [{
        qId: { type: String, required: true },
        qString: { type: String, required: true }
    }],
    eHost: { type: eventHostSchema, default: null }
})

/* Feedback Schema:
    Participant information for a given event.
*/
const participantsSchema = new mongoose.Schema({
    pUID: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    eID: { type: mongoose.Schema.Types.ObjectId, ref: 'Events', required: true },  //
    rsvpAnswers: [{
        qId: { type: String, required: true },
        aString: { type: String, required: true }
    }],
    confirmationEmailSent: { type: Boolean, default: false },
    reminderEmailSent: { type: Boolean, default: false },
})

/* Event Requests Schema:
    Tracks an event from officer submission through publication and operations.
*/
const eventRequestsSchema = new mongoose.Schema({
    requesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    organizerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    eventName: { type: String, required: true, trim: true, maxlength: 120 },
    requestingGroup: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    proposedStartDate: { type: Date, required: true },
    proposedEndDate: Date,
    audience: { type: String, trim: true, maxlength: 500 },
    rsvpEnabled: { type: Boolean, default: true },
    rsvpQuestions: [{ qId: String, qString: String }],
    status: {
        type: String,
        enum: ['draft', 'submitted', 'changes_requested', 'approved', 'denied', 'completed', 'cancelled'],
        default: 'submitted'
    },
    submittedAt: { type: Date, default: Date.now },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    changesRequestedAt: Date,
    changesRequestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    changesRequestedReason: { type: String, trim: true, maxlength: 2000 },
    approvedAt: Date,
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    deniedAt: Date,
    deniedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    denialReason: { type: String, trim: true, maxlength: 2000 },
    completedAt: Date,
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    publishedEventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Events', default: null },
    checkpoints: [{
        key: {
            type: String,
            enum: ['proposal', 'meeting', 'finance', 'room', 'marketing', 'purchases', 'completion', 'review'],
            required: true
        },
        status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending' },
        notes: { type: String, trim: true, maxlength: 2000 },
        link: { type: String, trim: true, maxlength: 1000 },
        completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
        completedAt: { type: Date, default: null },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
        updatedAt: { type: Date, default: null }
    }],
    finance: {
        allocatedCents: { type: Number, min: 0, default: null },
        actualSpendCents: { type: Number, min: 0, default: null },
        notes: { type: String, trim: true, maxlength: 2000 },
        approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
        approvedAt: { type: Date, default: null }
    },
    booking: {
        location: { type: String, trim: true, maxlength: 500 },
        startDate: Date,
        endDate: Date,
        notes: { type: String, trim: true, maxlength: 2000 },
        bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
        bookedAt: { type: Date, default: null }
    },
    slideTemplate: {
        name: { type: String, trim: true, maxlength: 120 },
        url: { type: String, trim: true, maxlength: 1000 },
        version: { type: String, trim: true, maxlength: 80 }
    },
    reviewLink: { type: String, trim: true, maxlength: 1000 },
    reviewReceivedAt: Date,
    reviewReceivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    eHost: { type: eventHostSchema, default: null },
    eShowParticipants: { type: Boolean, default: false }
}, { timestamps: true })

eventRequestsSchema.index({ status: 1, proposedStartDate: 1 })
eventRequestsSchema.index({ requesterId: 1, createdAt: -1 })

/* Event Reviews Schema:
    Stores the required organizer and distinct-member post-event reviews.
*/
const eventReviewsSchema = new mongoose.Schema({
    eventRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'EventRequests', required: true },
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    reviewerRole: { type: String, enum: ['organizer', 'member'], required: true },
    attendeeCount: { type: Number, min: 0 },
    whatWentWell: { type: String, trim: true, maxlength: 2000 },
    whatMissedExpectations: { type: String, trim: true, maxlength: 2000 },
    totalSpentCents: { type: Number, min: 0 },
    locationReview: { type: String, trim: true, maxlength: 2000 },
    timingReview: { type: String, trim: true, maxlength: 2000 },
    extenuatingCircumstances: { type: String, trim: true, maxlength: 2000 }
}, { timestamps: true })

eventReviewsSchema.index({ eventRequestId: 1, reviewerRole: 1 }, { unique: true })
eventReviewsSchema.index({ eventRequestId: 1, reviewerId: 1 }, { unique: true })

export {
    eventHostSchema as EventHost,
    eventsSchema as Event,
    participantsSchema as Participant,
    eventRequestsSchema,
    eventReviewsSchema
};
