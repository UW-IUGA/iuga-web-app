/*
Refer to the "IUGA Website Backend Doc" for more information.

Schemas addressed in events.js:
- Event
*/

import express from "express";
import mongoose from "mongoose";
import { sendError } from "../helpers/sendError.js";

var router = express.Router();
function validId(value) {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{24}$/i.test(value) &&
    mongoose.isValidObjectId(value)
  );
}

//-------------------------------Event Endpoints----------------------------------------------

// An event's outside link with only the fields visitors need, or nothing when it has no url.
const publicLink = (event) =>
  event.eAltLink?.url
    ? { eAltLink: { title: event.eAltLink.title, url: event.eAltLink.url } }
    : {};

// One event as visitors see it, signed in or not.
const toEventSummary = (event) => ({
  eId: event._id,
  eName: event.eName,
  eStartDate: event.eStartDate,
  eEndDate: event.eEndDate,
  eLocation: event.eLocation,
  eOrganizers: event.eOrganizers,
  eDescription: event.eDescription,
  eLabels: event.eLabels,
  eThumbnailPath: event.eThumbnailPath,
  ...publicLink(event),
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
            eAltLink: { title, url } the event's outside link, when it has one
        }]
*/
router.get("/", async function (req, res) {
  try {
    const events = await req.models.Event.find({ eUnpublishedAt: null });
    res.json(events.map(toEventSummary));
  } catch (error) {
    console.log(error);
    return sendError(res, 500);
  }
});

/*
Purpose: Get one published event's details.

Expected Request Information (<r> indicates a required field to include in the call):
- Parameters: <r> eId

Expected Response Information:
- 400 when eId is not a valid id, 404 when no published event has it
- return the same fields as one event in the list
*/
router.get("/id/:eId", async function (req, res) {
  try {
    const eId = req.params.eId;
    if (!validId(eId)) {
      return sendError(res, 400, "Invalid event ID");
    }

    const event = await req.models.Event.findById(eId);
    if (!event || event.eUnpublishedAt) {
      return sendError(res, 404, "Event not found");
    }

    return res.json(toEventSummary(event));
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
    const events = await req.models.Event.aggregate([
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

export default router;
