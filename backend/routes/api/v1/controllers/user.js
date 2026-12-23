/*
Refer to the "IUGA Website Backend Doc" for more information.

Schemas addressed in users.js:
- User
*/

import express from "express";
import { sendError } from "../helpers/sendError.js";
import { sendSuccess } from "../helpers/sendSuccess.js";
import { permissionsOf, requireAuth } from "../utils/auth.js";
import { createRateLimiter } from "../utils/rateLimit.js";
import { DUPLICATE_KEY } from "../../../../errorUtil.js";

var router = express.Router();
const loginRateLimiter = createRateLimiter({
  limit: 10,
  windowMs: 60_000,
});
const GRAPH_PROFILE_URL = "https://graph.microsoft.com/v1.0/me";
const GRAPH_REQUEST_TIMEOUT_MS = 5000;
const INVALID_AUTHORIZATION_MESSAGE = "Invalid access token";
const GRAPH_UNAVAILABLE_MESSAGE = "Authentication provider unavailable";
const INCOMPLETE_PROFILE_MESSAGE = "Authentication provider returned incomplete identity";

function readBearerToken(header) {
  if (typeof header !== "string") return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function readGraphProfile(userData) {
  const email = isNonEmptyString(userData?.mail)
    ? userData.mail.trim()
    : isNonEmptyString(userData?.userPrincipalName)
      ? userData.userPrincipalName.trim()
      : null;

  if (
    !email ||
    !isNonEmptyString(userData?.displayName) ||
    !isNonEmptyString(userData?.givenName) ||
    !isNonEmptyString(userData?.surname)
  ) {
    return null;
  }

  return {
    email,
    displayName: userData.displayName.trim(),
    firstName: userData.givenName.trim(),
    lastName: userData.surname.trim(),
  };
}

async function rotateSession(req) {
  if (typeof req.session.regenerate !== "function") return;
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

/*
    @endpoint: /login
    @method: GET
    @description: Given the Microsoft Access Token in the Authorization header,
                  get information about the user using Graph API. Save information
                  about the user if already exists. Create user session.
*/
router.post("/login", loginRateLimiter, async function (req, res) {
  const accessToken = readBearerToken(req.headers.authorization);
  if (!accessToken) {
    return sendError(res, 401, INVALID_AUTHORIZATION_MESSAGE);
  }

  let response;
  try {
    response = await fetch(GRAPH_PROFILE_URL, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(GRAPH_REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Graph login request failed:", error?.name ?? "unknown error");
    return sendError(res, 502, GRAPH_UNAVAILABLE_MESSAGE);
  }

  if (!response.ok) {
    if (response.status === 401) {
      return sendError(res, 401, INVALID_AUTHORIZATION_MESSAGE);
    }
    return sendError(res, 502, GRAPH_UNAVAILABLE_MESSAGE);
  }

  let userData;
  try {
    userData = await response.json();
  } catch (error) {
    console.error("Graph login response was not valid JSON:", error?.message);
    return sendError(res, 502, GRAPH_UNAVAILABLE_MESSAGE);
  }

  const profile = readGraphProfile(userData);
  if (!profile) {
    return sendError(res, 502, INCOMPLETE_PROFILE_MESSAGE);
  }

  try {
    await rotateSession(req);
  } catch (error) {
    console.error("Login session rotation failed:", error?.message);
    return sendError(res, 500);
  }

  try {
    let user = await req.models.User.findOne({ email: profile.email });
    const name = { first: profile.firstName, last: profile.lastName, display: profile.displayName };
    if (!user) {
      try {
        user = await new req.models.User({ name, email: profile.email }).save();
      } catch (error) {
        // Another first sign-in for this email inserted the user between our lookup and insert.
        if (error?.code !== DUPLICATE_KEY) throw error;
        user = await req.models.User.findOne({ email: profile.email });
      }
    } else {
      let changed = false;
      for (const [field, value] of Object.entries(name)) {
        if (user.name?.[field] !== value) {
          user.set(`name.${field}`, value);
          changed = true;
        }
      }
      if (changed) user = await user.save();
    }

    req.session.isAuthenticated = true;
    req.session.displayName = profile.displayName;
    req.session.email = profile.email;
    req.session.firstName = profile.firstName;
    req.session.lastName = profile.lastName;
    req.session.userId = user._id;
    return res.status(200).json(user);
  } catch (error) {
    console.error("Login persistence failed:", error?.message);
    return sendError(res, 500);
  }
});

/*
    @endpoint: /logout
    @method: POST
    @description: destroy user session.
*/
router.post("/logout", requireAuth, function (req, res) {
  req.session.destroy((error) => {
    if (error) {
      console.error("Logout session destruction failed:", error?.message);
      return sendError(res, 500);
    }
    return sendSuccess(res);
  });
});

// The signed-in user's name and email, read from their session.
router.get("/", requireAuth, async function (req, res) {
  res.status(200).json({
    firstName: req.session.firstName,
    lastName: req.session.lastName,
    displayName: req.session.displayName,
    email: req.session.email,
  });
});

/*
    @endpoint: /permissions
    @method: GET
    @description: List the signed-in user's permissions, read live from their
                  role assignments, so the site can offer the officer tools they
                  may use. Each tool's routes still check the permission themselves.

    Expected Response Information:
    - 200 { status: "success", permissions: string[] } in name order; empty for students without a role
    - 401 { status: "error", message: "Not authenticated" } when not logged in
    - 500 when role assignments cannot be read
*/
router.get("/permissions", requireAuth, async function (req, res) {
  res.set("Cache-Control", "private, no-store");
  try {
    return sendSuccess(res, { permissions: [...(await permissionsOf(req))].sort() });
  } catch (error) {
    console.error(error);
    return sendError(res, 500);
  }
});

export default router;
