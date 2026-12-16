// Builds and exports the Express application. It does NOT connect to the
// database or listen on a port: that is server.js's job.
import express from 'express';
import mongoose from 'mongoose';
import coursesRouter from './routes/courses.js';
import tasksRouter from './routes/tasks.js';
import notFound from './middleware/notFound.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // nginx sits in front and sets X-Forwarded-* headers

app.use(express.json({ limit: '100kb' }));

// Used by the Compose healthcheck: 200 only when the DB connection is up.
app.get('/api/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'db-down' });
});

// One router per resource.
app.use('/api/courses', coursesRouter);
app.use('/api/tasks', tasksRouter);

// Order matters: not-found after every router, the error handler last of all.
app.use(notFound);
app.use(errorHandler);

export default app;
