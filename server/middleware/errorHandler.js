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

  if (err?.code === 11000) {
    const details = Object.entries(err.keyValue ?? {}).map(([field, value]) => ({
      field,
      message: `${field} "${value}" already exists`,
    }));
    return new HttpError(409, 'Duplicate value', details);
  }

  // Errors raised by express.json() (body-parser inside Express).
  if (err?.type === 'entity.parse.failed') {
    return new HttpError(400, 'Invalid JSON');
  }
  if (err?.expose === true && Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    return new HttpError(err.status, err.message);
  }

  return new HttpError(500, GENERIC_MESSAGE);
}

// The ONE error-handling middleware. Express recognises it by its four parameters,
// so it must keep all four even though `next` is only used when headers were sent.
export default function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const httpError = toHttpError(err);

  if (httpError.status >= 500) {
    // Full details stay on the server; the client only sees the generic message.
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  }

  res.status(httpError.status).json({
    error: {
      status: httpError.status,
      message: httpError.message,
      details: httpError.details ?? [],
    },
  });
}
