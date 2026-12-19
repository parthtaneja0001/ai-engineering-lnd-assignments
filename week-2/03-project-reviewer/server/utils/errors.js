/** Client input problem -> 400. */
export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "RequestValidationError";
    this.status = 400;
  }
}

/** Model/provider failure or empty model output -> 502. Never carries provider metadata to the client. */
export class ProviderError extends Error {
  constructor(message, { cause } = {}) {
    super(message);
    this.name = "ProviderError";
    this.status = 502;
    if (cause) this.cause = cause;
  }
}

/** Wraps a database operation so DB failures are explicitly classified (-> 500), separate from provider errors. */
export class DatabaseError extends Error {
  constructor(message, { cause } = {}) {
    super(message);
    this.name = "DatabaseError";
    this.status = 500;
    if (cause) this.cause = cause;
  }
}

export async function db(operation, label = "database operation") {
  try {
    return await operation();
  } catch (err) {
    if (err instanceof DatabaseError) throw err;
    throw new DatabaseError(`${label} failed`, { cause: err });
  }
}
