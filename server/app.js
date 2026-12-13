import express from 'express';
import mongoose from 'mongoose';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { coursesRouter } from './routes/courses.js';
import { tasksRouter } from './routes/tasks.js';

// Builds and configures the Express application, but does not start it (that is server.js).
export const app = express();

app.disable('x-powered-by');
app.use(express.json());

// A small route to check that the API is up and connected to the database.
app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.json({ status: 'ok', database: connected ? 'connected' : 'disconnected' });
});

// One router per resource; the paths inside each router are relative to these prefixes.
app.use('/api/courses', coursesRouter);
app.use('/api/tasks', tasksRouter);

// Must stay last: first the not-found middleware, then the error handler (four parameters).
app.use(notFound);
app.use(errorHandler);