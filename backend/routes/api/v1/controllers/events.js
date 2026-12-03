/*
Refer to the "IUGA Website Backend Doc" for more information.

Schemas addressed in events.js:
- Events
- Participants
*/

import express from "express";
import mongoose from "mongoose";
import { sendError } from "../helpers/sendError.js";
import { sendSuccess } from "../helpers/sendSuccess.js";
import { requireAuth, isOwnerOrPermitted } from "../utils/auth.js";

const router = express.Router();
function validId(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{24}$/i.test(value) &&
    mongoose.isValidObjectId(value)
  );
}

function readRsvpAnswers(value) {
  if (!Array.isArray(value)) return "rsvpAnswers must be an array";

  for (const answer of value) {
    if (!answer || typeof answer !== "object" || Array.isArray(answer)) {
      return "Each RSVP answer must be an object";
    }
    if (
      typeof answer.qId !== "string" ||
      answer.qId.trim() === "" ||
      answer.qId.trim().length > 100
    ) {
      return "Each RSVP answer qId must be a non-empty string of 100 characters or fewer";
    }
    if (
      typeof answer.aString !== "string" ||
      answer.aString.length > 2000
    ) {
      return "Each RSVP answer aString must be a string of 2000 characters or fewer";
    }
  }

  return null;
}

// Keep historical HTTP links; newly published links are already validated as HTTPS.
function externalRegistration(event) {
  const link = event.eAltLink;
  if (!link?.url) return null;
  try {
    const { protocol } = new URL(link.url);
    return protocol === "https:" || protocol === "http:" ? link : null;
  } catch {
    return null;
  }
}

function hasNativeRegistration(event) {
  return event.eRsvpEnabled === true && !externalRegistration(event);
}

function eventQuestions(event) {
  const questions = new Map();
  for (const question of event.rsvpQuestions ?? []) {
    if (!questions.has(question.qId)) questions.set(question.qId, question);
  }
  return [...questions.values()];
}

function visibleAttendance(event) {
  return Boolean(event.eShowParticipants && hasNativeRegistration(event));
}

async function publicAttendees(Users, participants) {
  const ids = participants
    .filter(({ isPublic }) => isPublic === true)
    .map(({ pUID }) => pUID);
  if (!ids.length) return [];

  const users = await Users.find(
    { _id: { $in: ids }, uPrivate: { $ne: true } },
    "uDisplayName uFirstName uLastName",
  );
  return users.flatMap((user) => {
    const fullName = [user.uFirstName, user.uLastName].filter(Boolean).join(" ");
    const name = [user.uDisplayName, fullName].find(
      (value) => typeof value === "string" && value.trim() && !value.includes("@"),
    );
    return name ? [{ name: name.trim() }] : [];
  });
}

function eventRegistrationsFor(Participants, event, userId) {
  return Participants.find(
    { _id: { $in: event.eParticipants }, eID: event._id, pUID: userId },
    "_id",
  );
}

async function unlinkRegistrations({ Events, Participants }, eventId, participantIds) {
  if (!participantIds.length) return;
  const match = { $in: participantIds };
  const result = await Events.updateOne(
    { _id: eventId },
    { $pull: { eParticipants: match } },
  );
  if (!result.matchedCount) return;

  // Once unlinked, these IDs cannot become active again. A new RSVP gets a new ID.
  // A cleanup failure must not report a failed withdrawal after the roster changed.
  try {
    await Participants.deleteMany({ _id: match, eID: eventId });
  } catch (error) {
    console.error("Unable to delete detached event registrations:", error?.name);
  }
}

//-------------------------------Event Endpoints----------------------------------------------

// One event as the list endpoint returns it, for signed-in and signed-out visitors alike.
const toEventSummary = (event, hasRSVPd) => ({
  eId: event._id,
  eName: event.eName,
  eStartDate: event.eStartDate,
  eEndDate: event.eEndDate,
  eLocation: event.eLocation,
  eOrganizers: event.eOrganizers,
  eDescription: event.eDescription,
  eLabels: event.eLabels,
  eThumbnailPath: event.eThumbnailPath,
  ...(visibleAttendance(event) ? { participants: event.eParticipants.length, showParticipants: true } : {}),
  hasRSVPd,
});

/*
Purpose: List every event for the events calendar and homepage.

Expected Response Information:
- return [{
            eId: event id,
            eName: String event name,
            eStartDate: Date event starts,
            eEndDate: Date event ends,
            eLocation: String event location,
            eOrganizers: String event organizer(s),
            eDescription: String event description,
            eLabels: Array of String event category label(s),
            eThumbnailPath: String event thumbnail URL, when the event has one,
            hasRSVPd: Boolean whether the signed-in user has RSVPd (false when signed out)
        }]
*/
router.get("/", async function (req, res) {
  try {
    if (req.session.isAuthenticated) {
      const events = await req.models.Events.find({ eUnpublishedAt: null })
        .populate("eParticipants", "pUID")
        .exec();
      const userObjectId = new mongoose.Types.ObjectId(req.session.userId);
      const hasRSVPd = (event) =>
        event.eParticipants.some((participant) =>
          participant.pUID.equals(userObjectId),
        );

      res.json(events.map((event) => toEventSummary(event, hasRSVPd(event))));
    } else {
      const events = await req.models.Events.find({ eUnpublishedAt: null });

      res.json(events.map((event) => toEventSummary(event, false)));
    }
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

/*
Purpose: Get one event's details and, when signed in, the user's RSVP.

Expected Request Information (<r> indicates a required field to include in the call):
- Parameters: <r> eId

Expected Response Information:
- 400 when eId is not a valid id, 404 when no event has it
- return {
            eId, eName, eOrganizers, eStartDate, eEndDate, eLocation, eDescription,
            eLabels, eThumbnailPath, eAltLink,
            rsvpQuestions: Array of { qId, qString },
            rsvpAnswers: Array of { qId, aString }, the signed-in user's answers or [],
            participants: Number of RSVPs, or null when showParticipants is false,
            showParticipants: Boolean,
            publicAttendees: array of opted-in display names, only when attendance is visible,
            rsvpEnabled: Boolean,
            hasRSVPd: Boolean whether the signed-in user has RSVPd
        }
*/
router.get("/id/:eId", async function (req, res) {
  try {
    const eId = req.params.eId;
    if (!validId(eId)) {
      return sendError(res, 400, "Invalid event ID");
    }

    const event = await req.models.Events.findById(eId)
      .populate("eParticipants", "pUID isPublic rsvpAnswers eID")
      .exec();
    if (!event || event.eUnpublishedAt) {
      return sendError(res, 404, "Event not found");
    }

    const participants = event.eParticipants.filter(
      (participant) => String(participant.eID) === String(event._id),
    );
    const currentUser = req.session.isAuthenticated ? String(req.session.userId) : null;
    const ownRsvp = participants.find(({ pUID }) => currentUser === String(pUID));
    const showParticipants = visibleAttendance(event);

    const eventData = {
      eId: event._id,
      eName: event.eName,
      eOrganizers: event.eOrganizers,
      eStartDate: event.eStartDate,
      eEndDate: event.eEndDate,
      eLocation: event.eLocation,
      eDescription: event.eDescription,
      ePics: event.ePics,
      eLabels: event.eLabels,
      rsvpQuestions: eventQuestions(event),
      rsvpAnswers: (ownRsvp?.rsvpAnswers ?? []).map(({ qId, aString }) => ({ qId, aString })),
      participants: showParticipants ? participants.length : null,
      showParticipants,
      publicAttendees: showParticipants ? await publicAttendees(req.models.Users, participants) : [],
      eThumbnailPath: event.eThumbnailPath,
      rsvpEnabled: hasNativeRegistration(event),
      eAltLink: externalRegistration(event),
      hasRSVPd: Boolean(ownRsvp),
    };

    res.set("Cache-Control", "private, no-store");
    return res.json(eventData);
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

/*
Purpose: The 3 nearest future events, soonest first.

Expected Response Information:
- return [{
            eId: event id,
            eName: String event name,
            eStartDate: Date event starts,
            eOrganizers: String event organizer(s),
            eDescription: String event description,
            eLabels: Array of String event category label(s),
            eThumbnailPath: String event thumbnail URL, when the event has one
        }]
*/
router.get("/upcoming", async function (req, res) {
  try {
    const events = await req.models.Events.aggregate([
      {
        $match: {
          eStartDate: { $gt: new Date() },
          eUnpublishedAt: null,
        },
      },
      {
        $sort: { eStartDate: 1 },
      },
      {
        $limit: 3,
      },
      {
        $project: {
          eId: "$_id",
          eName: 1,
          eOrganizers: 1,
          eDescription: 1,
          eLabels: 1,
          eStartDate: 1,
          eThumbnailPath: 1,
          _id: 0,
        },
      },
    ]);

    res.json(events);
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

/*
Purpose: RSVP the signed-in user to an event. RSVP closes when the event starts.
Authentication/Authorization Requirements: Logged in

Expected Request Information (<r> indicates a required field to include in the call):
- Body: {
            <r> eId: the event's id,
            <r> rsvpAnswers: Array of { qId, aString } answers to the event's RSVP questions
            isPublic: true only with explicit consent to show the attendee's name
        }

Expected Response Information:
- { status: "success", message: "RSVP successful!" }
- 400 for an invalid eId or answers, RSVP turned off, an event that has started, or a repeat RSVP
- 404 when the event does not exist
*/
router.post("/rsvp", requireAuth, async function (req, res) {
  try {
    const { eId, rsvpAnswers, isPublic = false } = req.body ?? {};
    if (!validId(eId)) return sendError(res, 400, "Invalid event ID");
    const rsvpError = readRsvpAnswers(rsvpAnswers);
    if (rsvpError) return sendError(res, 400, rsvpError);
    if (typeof isPublic !== "boolean") return sendError(res, 400, "isPublic must be a boolean");

    const { Events, Participants } = req.models;
    const userId = new mongoose.Types.ObjectId(req.session.userId);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const event = await Events.findById(eId);
      if (!event || event.eUnpublishedAt) {
        return sendError(res, 404, "Event not found");
      }
      if (!hasNativeRegistration(event)) {
        return sendError(res, 400, "RSVP is not enabled for this event");
      }
      if (new Date() >= new Date(event.eStartDate)) {
        return sendError(res, 400, "The event has already started or passed.");
      }

      if (isPublic && !visibleAttendance(event)) {
        return sendError(res, 400, "The attendee list is closed. Try a private RSVP.");
      }

      const required = new Set(eventQuestions(event).map(({ qId }) => qId));
      if (
        rsvpAnswers.length !== required.size ||
        rsvpAnswers.some(({ qId, aString }) => !aString.trim() || !required.delete(qId))
      ) {
        return sendError(res, 400, "Please answer each of the event’s RSVP questions.");
      }

      const previous = await eventRegistrationsFor(Participants, event, userId);
      if (previous.length) return sendError(res, 400, "You already RSVPd!");

      const newParticipant = await new Participants({
        pUID: userId,
        eID: event._id,
        rsvpAnswers,
        isPublic,
        registeredAt: new Date(),
      }).save();

      // The event's link makes a registration active. A concurrent change to the
      // links forces a fresh duplicate check, even on standalone MongoDB.
      const originalLinks = [...event.eParticipants];
      const result = await Events.updateOne(
        {
          _id: event._id,
          eUnpublishedAt: null,
          eStartDate: { $gt: new Date() },
          eRsvpEnabled: true,
          ...(isPublic ? { eShowParticipants: true } : {}),
          "eAltLink.url": event.eAltLink?.url ?? null,
          ...(originalLinks.length
            ? { eParticipants: originalLinks }
            : { $or: [{ eParticipants: [] }, { eParticipants: { $exists: false } }] }),
        },
        { $push: { eParticipants: newParticipant._id } },
      );
      if (result.matchedCount) return sendSuccess(res, { message: "RSVP successful!" });

      // Delete only after a confirmed no-op, never when the write outcome is unknown.
      await Participants.deleteOne({ _id: newParticipant._id });
    }
    return sendError(res, 409, "The event changed while you registered. Please try again.");
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

// The route targets the signed-in caller's active registrations, never an ID from the browser.
router.delete("/rsvp/:eId", requireAuth, async function (req, res) {
  try {
    const { eId } = req.params;
    if (!validId(eId)) return sendError(res, 400, "Invalid event ID");
    const { Events, Participants } = req.models;
    const event = await Events.findById(eId);
    if (!event) return sendError(res, 404, "Event not found");

    const userId = new mongoose.Types.ObjectId(req.session.userId);
    const own = await eventRegistrationsFor(Participants, event, userId);
    await unlinkRegistrations(req.models, event._id, own.map(({ _id }) => _id));
    return sendSuccess(res);
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

/*
Purpose: User withdraws from an event
Authentication/Authorization Requirements: Logged in, (optional) is admin

Expected Request Information (<r> indicates a required field to include in the call):
- Parameters: eId, pId
- Queries: N/A
- Body: N/A

Expected Response Information:
- {
    status: "success"
  }
*/
router.delete("/withdraw/:eId/:pId", requireAuth, async function (req, res) {
  try {
    const pId = req.params.pId;
    const eId = req.params.eId;
    if (!validId(eId)) {
      return sendError(res, 400, "Invalid event ID");
    }
    if (!validId(pId)) {
      return sendError(res, 400, "Invalid participant ID");
    }

    const event = await req.models.Events.findById(eId);
    if (!event) {
      return sendError(res, 404, "Event not found");
    }

    const participant = await req.models.Participants.findById(pId);
    if (!participant || participant.eID?.toString() !== eId) {
      return sendError(res, 404, "Participant not found");
    }

    if (!(await isOwnerOrPermitted(req, participant.pUID, "events.participants.manage"))) {
      return sendError(
        res,
        403,
        "You are not authorized to withdraw this participant",
      );
    }

    const linked = event.eParticipants.find((id) => String(id) === pId);
    if (linked) await unlinkRegistrations(req.models, event._id, [linked]);

    return sendSuccess(res);
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

//Given a participant's id, pull their answer list, user profile, and other info about them
router.get("/:pId", requireAuth, async function (req, res) {
  try {
    const pId = req.params.pId;
    if (!validId(pId)) {
      return sendError(res, 400, "Invalid participant ID");
    }

    const participant = await req.models.Participants.findById(pId);
    if (!participant) {
      return sendError(res, 404, "Participant not found.");
    }

    if (!(await isOwnerOrPermitted(req, participant.pUID, "events.participants.manage"))) {
      return sendError(
        res,
        403,
        "You are not authorized to view this participant",
      );
    }

    const participantData = {
      id: pId,
      userId: participant.pUID,
      aList: participant.aList,
      isAnon: participant.isAnon,
    };
    return sendSuccess(res, { participant: participantData });
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

export default router;
