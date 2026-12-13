import mongoose from 'mongoose';
import { config } from './config.js';
import { app } from './app.js';
import { Course } from './models/Course.js';
import { Task } from './models/Task.js';

const MAX_ATTEMPTS = 10;
const RETRY_DELAY_MS = 3000;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// MongoDB may not be ready yet (for example while its container is still starting),
// so try several times before giving up.
async function connectWithRetry() {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 5000 });
      return;
    } catch (err) {
      console.error(`MongoDB connection attempt ${attempt}/${MAX_ATTEMPTS} failed: ${err.message}`);
      if (attempt === MAX_ATTEMPTS) {
        throw err;
      }
      await wait(RETRY_DELAY_MS);
    }
  }
}

async function start() {
  await connectWithRetry();
  // The host part of the URI only, so a password in the URI is never printed.
  console.log(`Connected to MongoDB at ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);

  // Build the indexes before the first request, so a duplicate is always refused by the database.
  await Promise.all([Course.init(), Task.init()]);

  // Only listen once the database is there. 0.0.0.0 makes the API reachable from other containers.
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`API listening on http://0.0.0.0:${config.port} (${config.nodeEnv})`);
  });

  // docker compose stop/down sends SIGTERM: stop accepting requests and close the database cleanly.
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => {
      console.log(`${signal} received, shutting down`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    });
  }
}

start().catch((err) => {
  console.error('Could not start the API:', err.message);
  process.exit(1);
});