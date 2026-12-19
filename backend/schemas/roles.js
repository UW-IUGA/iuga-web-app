import mongoose from 'mongoose';

/* Roles Schema:
    Defines a reusable officer role and the backend permissions it grants.
    Assignments point at a role by its _id; name is what officers see.
*/
export const Role = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    desc: { type: String, default: "" },
    permissions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    // Marks roles written by the local seed script, so it can find and reset them.
    seed: Boolean,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null }
}, { timestamps: true })

// Two roles cannot share a name, ignoring case.
Role.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } })

const Deactivation = new mongoose.Schema({
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    at: { type: Date, required: true }
}, { _id: false })

/* Role Assignments Schema:
    Connects users to roles and committees. assignedBy identifies the officer who made the
    assignment, and createdAt records when. An assignment is active until deactivated is set.
*/
export const RoleAssignment = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', required: true },
    roleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Roles', required: true },
    committeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Committees', default: null },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Users', default: null },
    expiresAt: { type: Date, default: null },
    deactivated: { type: Deactivation, default: null }
}, { timestamps: true })

RoleAssignment.index({ userId: 1, deactivated: 1 })
RoleAssignment.index({ roleId: 1, deactivated: 1 })
