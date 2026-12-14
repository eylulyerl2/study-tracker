import express from 'express';
import mongoose from 'mongoose';
import { STATUSES, Task } from '../models/Task.js';
import { Course } from '../models/Course.js';
import { HttpError } from '../middleware/HttpError.js';
import { validateId } from '../middleware/validateId.js';
import { pick } from '../utils/pick.js';

// Mounted in app.js under /api/tasks, so every path here is relative to that.
export const tasksRouter = express.Router();

// A new task may set these; an existing task may only change title, status and dueDate.
const CREATE_FIELDS = ['title', 'course', 'status', 'dueDate'];
const UPDATE_FIELDS = ['title', 'status', 'dueDate'];

// The course of every task in a response is the object { id, name, code }, not just an id.
const COURSE_SUMMARY = 'name code';

tasksRouter.param('id', validateId);

async function findTask(id) {
  const task = await Task.findById(id).populate('course', COURSE_SUMMARY);
  if (!task) {
    throw new HttpError(404, `Task ${id} not found`);
  }
  return task;
}

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

// Reads one query parameter as a single string. An empty value counts as "not given";
// a repeated parameter (?status=todo&status=done) is an array and therefore invalid.
function readParam(query, name, errors) {
  const value = query[name];
  if (value === undefined || value === '') {
    return undefined;
  }
  if (typeof value !== 'string') {
    errors.push({ field: name, message: `${name} must be given once` });
    return undefined;
  }
  return value.trim();
}

// A whole number, written only with digits, at least min and (if given) at most max.
function readInteger(query, name, { min, max = Number.MAX_SAFE_INTEGER, fallback }, errors) {
  const raw = readParam(query, name, errors);
  if (raw === undefined) {
    return fallback;
  }
  const number = Number(raw);
  if (!/^\d+$/.test(raw) || number < min || number > max) {
    const range = max === Number.MAX_SAFE_INTEGER ? `of at least ${min}` : `between ${min} and ${max}`;
    errors.push({ field: name, message: `${name} must be a whole number ${range}` });
    return fallback;
  }
  return number;
}

// Turns ?status=&course=&page=&limit= into a MongoDB filter and pagination values.
// Every problem is collected, so one 400 lists all invalid parameters at once.
function parseListQuery(query) {
  const errors = [];
  const filter = {};

  const status = readParam(query, 'status', errors);
  if (status !== undefined) {
    if (STATUSES.includes(status)) {
      filter.status = status;
    } else {
      errors.push({ field: 'status', message: `status must be one of: ${STATUSES.join(', ')}` });
    }
  }

  const course = readParam(query, 'course', errors);
  if (course !== undefined) {
    if (mongoose.isObjectIdOrHexString(course)) {
      filter.course = course;
    } else {
      errors.push({ field: 'course', message: `"${course}" is not a valid id` });
    }
  }

  const page = readInteger(query, 'page', { min: 1, fallback: 1 }, errors);
  const limit = readInteger(query, 'limit', { min: 1, max: MAX_LIMIT, fallback: DEFAULT_LIMIT }, errors);

  if (errors.length > 0) {
    throw new HttpError(400, 'Invalid query parameters', errors);
  }
  return { filter, page, limit };
}

// GET /api/tasks?status=todo&course=<id>&page=1&limit=10
// Answers { items, page, limit, total }, newest first, with each task's course as { id, name, code }.
tasksRouter.get('/', async (req, res) => {
  const { filter, page, limit } = parseListQuery(req.query);

  const [items, total] = await Promise.all([
    Task.find(filter)
      // _id breaks ties between tasks created in the same millisecond, so pages never overlap.
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('course', COURSE_SUMMARY),
    Task.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total });
});

// GET /api/tasks/:id
tasksRouter.get('/:id', async (req, res) => {
  res.json(await findTask(req.params.id));
});

// POST /api/tasks: 201, 400 (validation, including a malformed course id) or 404 (unknown course).
tasksRouter.post('/', async (req, res) => {
  const task = new Task(pick(req.body, CREATE_FIELDS));
  // First the schema rules (title, a well-formed course id, status, date) ...
  await task.validate();
  // ... then the reference: a task must never point to a course that does not exist.
  if (!(await Course.exists({ _id: task.course }))) {
    throw new HttpError(404, `Course ${task.course} not found`, [
      { field: 'course', message: 'No course with this id exists' },
    ]);
  }
  await task.save();
  await task.populate('course', COURSE_SUMMARY);
  res.status(201).location(`/api/tasks/${task.id}`).json(task);
});

// PATCH /api/tasks/:id: change title, status and/or dueDate. save() runs every schema validator.
tasksRouter.patch('/:id', async (req, res) => {
  const task = await findTask(req.params.id);
  task.set(pick(req.body, UPDATE_FIELDS));
  await task.save();
  res.json(task);
});

// DELETE /api/tasks/:id
tasksRouter.delete('/:id', async (req, res) => {
  const task = await findTask(req.params.id);
  await task.deleteOne();
  res.status(204).end();
});