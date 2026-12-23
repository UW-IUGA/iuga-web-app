// MongoDB refused a write because a unique index already holds that value.
export const DUPLICATE_KEY = 11000;

// An error whose message is safe to show the user. `details` are for the server log only.
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
  }
}
