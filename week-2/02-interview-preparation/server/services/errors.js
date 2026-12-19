/** Raised for invalid client input (mapped to HTTP 400). */
export class BadRequestError extends Error {
  constructor(message) {
    super(message);
    this.name = "BadRequestError";
    this.status = 400;
  }
}

/** Raised when a referenced record does not exist (HTTP 404). */
export class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = "NotFoundError";
    this.status = 404;
  }
}

/**
 * Raised when the model provider fails, returns empty text or unusable output (HTTP 502).
 * `cause` is kept for server logs only and is never sent to the client.
 */
export class ProviderError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "ProviderError";
    this.status = 502;
    this.cause = cause;
  }
}
