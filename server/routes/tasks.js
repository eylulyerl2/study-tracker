import express from 'express';
import { Task } from '../models/Task.js';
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

// GET /api/tasks: all tasks, newest first (filters and pagination come in the next step).
tasksRouter.get('/', async (req, res) => {
  const tasks = await Task.find().sort({ createdAt: -1, _id: -1 }).populate('course', COURSE_SUMMARY);
  res.json(tasks);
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