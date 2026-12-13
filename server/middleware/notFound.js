import { HttpError } from './HttpError.js';

// Registered after all routers: every URL that no route answered becomes a 404 HttpError,
// so the error handler answers it with JSON like every other error (never Express's HTML page).
export function notFound(req, res, next) {
  next(new HttpError(404, `Cannot ${req.method} ${req.originalUrl}`));
}