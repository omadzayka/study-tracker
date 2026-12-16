// Entry point: connect to MongoDB first, then start listening.
import mongoose from 'mongoose';
import app from './app.js';
import config from './config.js';
import Course from './models/Course.js';
import Task from './models/Task.js';

async function start() {
  try {
    await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 10_000 });
    // Wait until the indexes (including the unique index on Course.code) exist.
    await Promise.all([Course.init(), Task.init()]);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    // Exit non-zero; in Compose `restart: unless-stopped` starts us again.
    process.exit(1);
  }

  const server = app.listen(config.port, config.host, () => {
    console.log(`API listening on http://${config.host}:${config.port} (${config.nodeEnv})`);
  });

  // `docker compose stop` sends SIGTERM: close cleanly instead of being killed.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start();
