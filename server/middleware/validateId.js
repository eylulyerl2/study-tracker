import mongoose from 'mongoose';
import { HttpError } from './HttpError.js';

// Used with router.param('id', ...): a malformed :id is a 400 before any query runs.
// isObjectIdOrHexString only accepts 24 hexadecimal characters (or a real ObjectId).
export function validateId(req, res, next, id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return next(new HttpError(400, 'Invalid id', [{ field: 'id', message: `"${id}" is not a valid id` }]));
  }
  next();
}