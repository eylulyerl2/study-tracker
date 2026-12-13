import express from 'express';
import mongoose from 'mongoose';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

// Builds and configures the Express application, but does not start it (that is server.js).
export const app = express();

app.disable('x-powered-by');
app.use(express.json());

// A small route to check that the API is up and connected to the database.
app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.json({ status: 'ok', database: connected ? 'connected' : 'disconnected' });
});

// The routers for /api/courses and /api/tasks are mounted here.

// Must stay last: first the not-found middleware, then the error handler (four parameters).
app.use(notFound);
app.use(errorHandler);