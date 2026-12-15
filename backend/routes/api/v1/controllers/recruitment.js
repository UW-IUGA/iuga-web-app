/*
Purpose: Report whether a committee's recruitment campaign is open so the Get Involved page can offer the
         application form or fall back to direct contact. Officers create, change, and delete campaigns on the
         admin Recruitment page, so a new committee needs no deploy.

Authentication/Authorization Requirements:
- GET /:committee: None. Recruitment status is public.
- Every /admin/campaigns route: the recruitment.manage permission, checked on every request.

Expected Request Information:
- GET /:committee: the committee name in the path, matched exactly.
- GET /admin/campaigns: none.
- PUT /admin/campaigns/:committee: body { formUrl, closesAt }
  (committee is 1 to 80 characters; formUrl is an https link up to 500 characters; closesAt is an ISO date
  and time that parses)
- DELETE /admin/campaigns/:committee: none.

Expected Response Information:
- GET /:committee: 200 { status: "success", application: { isOpen: true, formUrl, closesAt } } when an open
  campaign exists; 200 { status: "success", application: { isOpen: false } } when it is closed or missing.
- GET /admin/campaigns: 200 { status: "success", campaigns: [{ committee, formUrl, closesAt, isOpen }] }, every
  campaign including closed ones, sorted by committee.
- PUT /admin/campaigns/:committee: 200 { status: "success", campaign: { committee, formUrl, closesAt, isOpen } },
  created or updated.
- DELETE /admin/campaigns/:committee: 200 { status: "success" }.
  - 400 Invalid input (with a plain-English message)
  - 401 Not authenticated
  - 403 Not authorized
  - 404 No campaign for that committee
  - 500 Database failure
Responses are not cached.
*/

import express from "express";
import { sendError } from "../helpers/sendError.js";
import { sendSuccess } from "../helpers/sendSuccess.js";
import { requirePermission } from "../utils/auth.js";

const MAX_COMMITTEE = 80;
const MAX_FORM_URL = 500;
const ISO_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;

function publicCampaign(campaign, nowMs) {
  const closesAt = new Date(campaign.closesAt);
  return {
    committee: campaign.committee,
    formUrl: campaign.formUrl, // Microsoft form etc...
    closesAt: closesAt.toISOString(),
    isOpen: closesAt.getTime() > nowMs,
  };
}

function readCommittee(value) {
  const committee = typeof value === "string" ? value.trim() : "";
  if (!committee || committee.length > MAX_COMMITTEE) {
    return {
      error: `Enter a committee name of 1 to ${MAX_COMMITTEE} characters.`,
    };
  }
  return { committee };
}

function readCampaign(body) {
  const formUrl = typeof body?.formUrl === "string" ? body.formUrl.trim() : "";
  let parsedUrl = null;
  if (formUrl && formUrl.length <= MAX_FORM_URL) {
    try {
      parsedUrl = new URL(formUrl);
    } catch {
      parsedUrl = null;
    }
  }
  if (parsedUrl?.protocol !== "https:") {
    return {
      error: `Enter the application form's link starting with https://, up to ${MAX_FORM_URL} characters.`,
    };
  }

  const closesText =
    typeof body?.closesAt === "string" ? body.closesAt.trim() : "";
  const closesMs = ISO_DATE_TIME.test(closesText)
    ? Date.parse(closesText)
    : NaN;
  if (Number.isNaN(closesMs)) {
    return {
      error:
        "Enter the closing time as an ISO date, such as 2026-10-18T23:59:00-07:00.",
    };
  }

  return { fields: { formUrl, closesAt: new Date(closesMs) } };
}

const router = express.Router();
const requireRecruitmentManager = requirePermission("recruitment.manage");

router.use("/admin", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

/*
Purpose: List every recruitment campaign, open or closed, for the admin page.
Authentication/Authorization Requirements: recruitment.manage.
*/
router.get("/admin/campaigns", requireRecruitmentManager, async (req, res) => {
  try {
    const rows = await req.models.CommitteeRecruitment.find({})
      .sort({ committee: 1 })
      .lean()
      .exec();
    const nowMs = Date.now();
    return sendSuccess(res, {
      campaigns: rows.map((row) => publicCampaign(row, nowMs)),
    });
  } catch (error) {
    console.error("Could not list recruitment campaigns:", error);
    return sendError(res, 500);
  }
});

/*
Purpose: Create or replace the campaign for one committee.
Authentication/Authorization Requirements: recruitment.manage.
*/
router.put(
  "/admin/campaigns/:committee",
  requireRecruitmentManager,
  async (req, res) => {
    const { committee, error: committeeError } = readCommittee(
      req.params.committee,
    );
    if (committeeError) return sendError(res, 400, committeeError);

    const { fields, error: campaignError } = readCampaign(req.body);
    if (campaignError) return sendError(res, 400, campaignError);

    try {
      const campaign = await req.models.CommitteeRecruitment.findOneAndUpdate(
        { committee },
        { $set: fields },
        { upsert: true, returnDocument: "after" },
      )
        .lean()
        .exec();
      return sendSuccess(res, {
        campaign: publicCampaign(campaign, Date.now()),
      });
    } catch (error) {
      console.error("Could not save recruitment campaign:", error);
      return sendError(res, 500);
    }
  },
);

/*
Purpose: Delete the campaign for one committee.
Authentication/Authorization Requirements: recruitment.manage.
*/
router.delete(
  "/admin/campaigns/:committee",
  requireRecruitmentManager,
  async (req, res) => {
    const { committee, error: committeeError } = readCommittee(
      req.params.committee,
    );
    if (committeeError) return sendError(res, 400, committeeError);

    try {
      const result = await req.models.CommitteeRecruitment.deleteOne({
        committee,
      }).exec();
      if (result.deletedCount === 0) {
        return sendError(
          res,
          404,
          "No recruitment campaign exists for that committee.",
        );
      }
      return sendSuccess(res);
    } catch (error) {
      console.error("Could not delete recruitment campaign:", error);
      return sendError(res, 500);
    }
  },
);

/*
Purpose: Read whether one committee's recruitment campaign is open.
Authentication/Authorization Requirements: None (public).
*/
router.get("/:committee", async (req, res) => {
  res.set("Cache-Control", "no-store");

  try {
    const campaign = await req.models.CommitteeRecruitment.findOne({
      committee: req.params.committee,
      closesAt: { $gt: new Date() },
    })
      .lean()
      .exec();

    if (!campaign) {
      return sendSuccess(res, { application: { isOpen: false } });
    }

    return sendSuccess(res, {
      application: {
        isOpen: true,
        formUrl: campaign.formUrl,
        closesAt: campaign.closesAt,
      },
    });
  } catch (error) {
    console.error("Could not read recruitment campaign status:", error);
    return sendError(res, 500);
  }
});

export default router;
