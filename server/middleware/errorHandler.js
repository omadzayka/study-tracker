import mongoose from 'mongoose';
import HttpError from './HttpError.js';

const GENERIC_MESSAGE = 'Internal server error';

// Turn a Mongoose validation sub-error into a short, client-friendly message.
function describeFieldError(err) {
  if (err instanceof mongoose.Error.CastError) {
    return `Invalid value for ${err.path}`;
  }
  return err.message;
}

// Map any thrown value to { status, message, details }.
function toHttpError(err) {
  if (err instanceof HttpError) {
    return err;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: describeFieldError(e),
    }));
    return new HttpError(400, 'Validation failed', details);
  }

  if (err instanceof mongoose.Error.CastError) {
    // A malformed :id ends up here. A bad value for another field in an
    // update query (e.g. dueDate: "tomorrow") is a validation problem instead.
    if (err.path === '_id') {
      return new HttpError(400, 'Invalid id');
    }
    return new HttpError(400, 'Validation failed', [
      { field: err.path, message: describeFieldError(err) },
    ]);
  }