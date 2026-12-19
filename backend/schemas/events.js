import mongoose from 'mongoose';

// Keep the published host name even when there is no linked user.
export const EventHost = new mongoose.Schema({
    name: { type: String, trim: true, maxlength: 120, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null }
}, { _id: false })

export const Event = new mongoose.Schema({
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
    eHost: { type: EventHost, default: null }
})
