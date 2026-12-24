/*
Refer to the "IUGA Website Backend Doc" for more information.

Schemas addressed in roles.js:
- Role
- RoleAssignment
- User

Purpose: Manage role definitions and provide the read-only data needed by
         authorized officers to assign roles later.
*/

import express from "express";
import mongoose from "mongoose";
import { sendError } from "../helpers/sendError.js";
import { sendSuccess } from "../helpers/sendSuccess.js";
import { isKnownPermission, requirePermission } from "../utils/auth.js";
import { DUPLICATE_KEY } from "../../../../errorUtil.js";

const USER_PAGE_SIZE = 25;
const USER_SEARCH_MAX_LENGTH = 120;

const router = express.Router();

const ROLE_NAME_MAX_LENGTH = 80;
const ROLE_DESC_MAX_LENGTH = 500;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isProvided(value) {
  return value !== undefined && value !== null;
}

function normalizeRoleFields(body, partial) {
  const source = body ?? {};
  const fields = {};
  const name = typeof source.name === "string" ? source.name.trim() : undefined;
  const desc = typeof source.desc === "string" ? source.desc.trim() : undefined;

  if (!partial || name !== undefined) fields.name = name;
  if (!partial || desc !== undefined) fields.desc = desc ?? "";
  if (!partial || source.permissions !== undefined) {
    fields.permissions = source.permissions;
  }
  if (source.isActive !== undefined) fields.isActive = source.isActive;

  return fields;
}

function validateRoleFields(fields, partial) {
  if (!partial && !fields.name) {
    return "name is required";
  }
  if (partial && fields.name !== undefined && !fields.name) {
    return "name cannot be empty";
  }

  const maxLengths = {
    name: ROLE_NAME_MAX_LENGTH,
    desc: ROLE_DESC_MAX_LENGTH,
  };
  for (const [field, maxLength] of Object.entries(maxLengths)) {
    if (fields[field] && fields[field].length > maxLength) {
      return `${field} must be ${maxLength} characters or fewer`;
    }
  }

  if (
    fields.permissions !== undefined &&
    (!Array.isArray(fields.permissions) ||
      fields.permissions.some(
        (permission) => !isKnownPermission(permission),
      ))
  ) {
    return "permissions contains an unknown permission";
  }
  if (fields.isActive !== undefined && typeof fields.isActive !== "boolean") {
    return "isActive must be a boolean";
  }

  return null;
}

function readRoleFields(body = {}, partial = false) {
  const fields = normalizeRoleFields(body, partial);
  const error = validateRoleFields(fields, partial);
  return error ? { error } : { fields };
}

/*
Purpose: List role definitions so authorized officers can manage the role catalog.
Authentication/Authorization Requirements: users.roles.manage
*/
router.get("/", requirePermission("users.roles.manage"), async (req, res) => {
  try {
    const roles = await req.models.Role.find().collation({ locale: "en", strength: 2 }).sort({ name: 1 }).lean();
    return sendSuccess(res, { roles });
  } catch (error) {
    console.error(error);
    return sendError(res, 500);
  }
});

/*
Purpose: Create a role definition using only backend-approved permissions.
Authentication/Authorization Requirements: users.roles.manage
*/
router.post("/", requirePermission("users.roles.manage"), async (req, res) => {
  const { fields, error } = readRoleFields(req.body);
  if (error) return sendError(res, 400, error);

  try {
    const role = await req.models.Role.create({
      ...fields,
      createdBy: req.session.userId,
      updatedBy: req.session.userId,
    });
    return res.status(201).json({ status: "success", role });
  } catch (err) {
    if (err?.code === DUPLICATE_KEY) return sendError(res, 409, "A role with that name already exists");
    console.error(err);
    return sendError(res, 500);
  }
});

/*
Purpose: Update a role definition.
Authentication/Authorization Requirements: users.roles.manage
*/
router.patch(
  "/:id",
  requirePermission("users.roles.manage"),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid role ID");
    }

    const { fields, error } = readRoleFields(req.body, true);
    if (error) return sendError(res, 400, error);
    fields.updatedBy = req.session.userId;

    try {
      const role = await req.models.Role.findByIdAndUpdate(
        req.params.id,
        { $set: fields },
        { returnDocument: "after", runValidators: true },
      );
      if (!role) return sendError(res, 404, "Role not found");
      return sendSuccess(res, { role });
    } catch (err) {
      if (err?.code === DUPLICATE_KEY) return sendError(res, 409, "A role with that name already exists");
      console.error(err);
      return sendError(res, 500);
    }
  },
);

/*
Purpose: List users for the role-management interface, A to Z by name, a page at a time, without returning
         secrets. An empty search lists everyone; otherwise name or email must contain it.
Authentication/Authorization Requirements: users.roles.manage
Expected Request Information: Query search (optional, at most 120 characters) and page (1 or more, default 1).
Expected Response Information: 200 { users, page, pageSize, total }; 400 for a search that is too long.
*/
router.get(
  "/users",
  requirePermission("users.roles.manage"),
  async (req, res) => {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim() : "";
    if (search.length > USER_SEARCH_MAX_LENGTH)
      return sendError(res, 400, `search must be at most ${USER_SEARCH_MAX_LENGTH} characters`);
    const requestedPage = Number.parseInt(req.query.page, 10);
    const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;

    try {
      const pattern = new RegExp(escapeRegex(search), "i");
      const filter = search
        ? {
            $or: [
              { "name.display": pattern },
              { "name.first": pattern },
              { "name.last": pattern },
              { email: pattern },
            ],
          }
        : {};
      const [users, total] = await Promise.all([
        req.models.User.find(filter)
          .select("_id name email")
          .sort({ "name.display": 1, email: 1, _id: 1 })
          .skip((page - 1) * USER_PAGE_SIZE)
          .limit(USER_PAGE_SIZE)
          .lean(),
        req.models.User.countDocuments(filter),
      ]);

      return sendSuccess(res, { users, page, pageSize: USER_PAGE_SIZE, total });
    } catch (error) {
      console.error(error);
      return sendError(res, 500);
    }
  },
);

/*
Purpose: Read a user's active assignments before implementing assignment mutations.
Authentication/Authorization Requirements: users.roles.manage
*/
router.get(
  "/users/:id/assignments",
  requirePermission("users.roles.manage"),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid user ID");
    }

    try {
      const assignments = await req.models.RoleAssignment.find({
        userId: req.params.id,
        deactivated: null,
      })
        .populate("roleId")
        .populate("committeeId")
        .lean();

      return sendSuccess(res, { assignments });
    } catch (error) {
      console.error(error);
      return sendError(res, 500);
    }
  },
);

/*
Purpose: Assign a role to a user.
Authentication/Authorization Requirements: users.roles.manage
*/
router.post(
  "/users/:id/assignments",
  requirePermission("users.roles.manage"),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid user ID");
    }

    const { roleId, committeeId, expiresAt } = req.body ?? {};

    if (!roleId || !mongoose.isValidObjectId(roleId)) {
      return sendError(res, 400, "Invalid role ID");
    }

    if (isProvided(committeeId) && !mongoose.isValidObjectId(committeeId)) {
      return sendError(res, 400, "Invalid committee ID");
    }

    let expiration = null;
    if (isProvided(expiresAt)) {
      expiration = new Date(expiresAt);
      if (Number.isNaN(expiration.getTime())) {
        return sendError(res, 400, "Invalid expiration date");
      }
    }

    try {
      const user = await req.models.User.findById(req.params.id);
      if (!user) {
        return sendError(res, 404, "User not found");
      }

      const role = await req.models.Role.findById(roleId);
      if (!role) {
        return sendError(res, 404, "Role not found");
      }
      if (!role.isActive) {
        return sendError(res, 409, "Role is inactive");
      }

      if (isProvided(committeeId)) {
        const committee = await req.models.Committee.findById(committeeId);
        if (!committee) {
          return sendError(res, 404, "Committee not found");
        }
      }

      const existingAssignment = await req.models.RoleAssignment.findOne({
        userId: req.params.id,
        roleId,
        deactivated: null,
      });
      if (existingAssignment) {
        return sendError(res, 409, "Role already assigned");
      }

      const assignment = await req.models.RoleAssignment.create({
        userId: req.params.id,
        roleId,
        committeeId: committeeId ?? null,
        assignedBy: req.session.userId,
        expiresAt: expiration,
      });

      return res.status(201).json({ status: "success", assignment });
    } catch (error) {
      console.error(error);
      return sendError(res, 500);
    }
  },
);

/*
Purpose: Deactivate a user's role assignment without deleting its history.
Authentication/Authorization Requirements: users.roles.manage
*/
router.delete(
  "/users/:id/assignments/:assignmentId",
  requirePermission("users.roles.manage"),
  async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid user ID");
    }
    if (!mongoose.isValidObjectId(req.params.assignmentId)) {
      return sendError(res, 400, "Invalid assignment ID");
    }

    try {
      const assignment = await req.models.RoleAssignment.findOneAndUpdate(
        {
          _id: req.params.assignmentId,
          userId: req.params.id,
          deactivated: null,
        },
        {
          $set: {
            deactivated: { by: req.session.userId, at: new Date() },
          },
        },
        { returnDocument: "after", runValidators: true },
      );

      if (!assignment) {
        return sendError(res, 404, "Active assignment not found");
      }
      return sendSuccess(res, { assignment });
    } catch (error) {
      console.error(error);
      return sendError(res, 500);
    }
  },
);

export default router;
