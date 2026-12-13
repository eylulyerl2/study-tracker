import mongoose from 'mongoose';
import { HttpError } from './HttpError.js';

// Turns any error into { status, message, details }. Only this function decides what the client sees.
function describe(err) {
  if (err instanceof HttpError) {
    return { status: err.status, message: err.message, details: err.details };
  }

  // A schema rule failed (on create, or on an update that runs the validators).
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((error) => ({
      field: error.path,
      message: error.message,
    }));
    return { status: 400, message: 'Validation failed', details };
  }

  // A value could not be converted, for example a malformed id in the URL or the body.
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, message: 'Invalid id', details: [{ field: err.path, message: `"${err.value}" is not a valid id` }] };
  }

  // The database's unique index refused a second document with the same value.
  if (err?.code === 11000) {
    const details = Object.entries(err.keyValue ?? {}).map(([field, value]) => ({
      field,
      message: `${field} "${value}" already exists`,
    }));
    return { status: 409, message: 'Duplicate value', details };
  }

  // express.json() could not parse the request body.
  if (err?.type === 'entity.parse.failed') {
    return { status: 400, message: 'Invalid JSON', details: [] };
  }

  // Anything else is our fault: the client only gets a generic message.
  return { status: 500, message: 'Internal server error', details: [] };
}

// The one error-handling middleware. It has four parameters and is registered last in app.js.
export function errorHandler(err, req, res, next) {
  // The response has already started (headers sent): we cannot send JSON any more,
  // so let Express close the connection.
  if (res.headersSent) {
    return next(err);
  }

  const { status, message, details } = describe(err);

  if (status >= 500) {
    // The full error (with stack) is only written to the server log.
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  }

  res.status(status).json({ error: { status, message, details } });
}