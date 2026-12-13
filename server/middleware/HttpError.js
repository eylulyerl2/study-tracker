// An error that already knows its HTTP status. Routes throw it; the error handler turns it into JSON.
export class HttpError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    // Optional list of { field, message } objects, for example for a 400.
    this.details = details;
  }
}