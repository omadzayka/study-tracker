import HttpError from './HttpError.js';

// Registered after all routers: anything that reaches it matched no route.
export default function notFound(req, res, next) {
  const path = req.originalUrl.split('?')[0];
  next(new HttpError(404, `Cannot ${req.method} ${path}`));
}
