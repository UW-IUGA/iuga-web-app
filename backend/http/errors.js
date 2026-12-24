import { HttpError } from "../errorUtil.js";
import { sendError } from "../routes/api/v1/helpers/sendError.js";

/*
 * @behavior Convert deliberate, parser, and unexpected Express errors into the API error envelope.
 * @param error — the failure raised by an earlier middleware or route
 * @returns a stable client response without exposing server details
 */
export function httpErrorHandler(error, req, res, _next) {
  if (error instanceof HttpError) {
    return sendError(res, error.status, error.message);
  }
  if (error?.type === "entity.too.large" || error?.status === 413) {
    return sendError(res, 413, "Request body is too large");
  }
  if (error instanceof SyntaxError && error.status === 400) {
    return sendError(res, 400, "Malformed JSON request body");
  }
  if (error?.message === "CORS origin not allowed") {
    return sendError(res, 403, "Origin is not allowed");
  }

  // Error messages and query strings can hold names and emails, so neither is logged.
  const path = req.originalUrl?.split("?")[0];
  console.error("Unhandled HTTP error:", req.method, path, error?.name ?? "Error", error?.code ?? "unknown");
  return sendError(res, 500);
}

/*
 * @behavior Convert SPA delivery failures into a generic API error response.
 * @param res — the Express response to complete
 * @param error — the delivery failure to log without exposing to the client
 * @returns the completed generic server-error response
 */
export function sendSpaError(res, error) {
  console.error("SPA delivery failed:", error?.message ?? "unknown error");
  return sendError(res, 500);
}
