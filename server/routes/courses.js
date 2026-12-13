import express from 'express';
import { Course } from '../models/Course.js';
import { Task } from '../models/Task.js';
import { HttpError } from '../middleware/HttpError.js';
import { validateId } from '../middleware/validateId.js';
import { pick } from '../utils/pick.js';

// Mounted in app.js under /api/courses, so every path here is relative to that.
export const coursesRouter = express.Router();

// The only fields a client may send for a course.
const COURSE_FIELDS = ['name', 'code'];

coursesRouter.param('id', validateId);

// Loads a course or throws a 404 that the error handler turns into JSON.
async function findCourse(id) {
  const course = await Course.findById(id);
  if (!course) {
    throw new HttpError(404, `Course ${id} not found`);
  }
  return course;
}

// GET /api/courses: all courses, sorted by code.
coursesRouter.get('/', async (req, res) => {
  const courses = await Course.find().sort({ code: 1 });
  res.json(courses);
});

// GET /api/courses/:id
coursesRouter.get('/:id', async (req, res) => {
  res.json(await findCourse(req.params.id));
});

// POST /api/courses: 201, 400 (validation) or 409 (duplicate code, from the unique index).
coursesRouter.post('/', async (req, res) => {
  const course = await Course.create(pick(req.body, COURSE_FIELDS));
  res.status(201).location(`/api/courses/${course.id}`).json(course);
});

// PATCH /api/courses/:id: change name and/or code. save() runs every schema validator.
coursesRouter.patch('/:id', async (req, res) => {
  const course = await findCourse(req.params.id);
  course.set(pick(req.body, COURSE_FIELDS));
  await course.save();
  res.json(course);
});

// DELETE /api/courses/:id: 409 while tasks still point to the course,
// so the database never contains a task whose course is missing.
coursesRouter.delete('/:id', async (req, res) => {
  const course = await findCourse(req.params.id);
  const taskCount = await Task.countDocuments({ course: course._id });
  if (taskCount > 0) {
    throw new HttpError(409, `Course ${course.code} still has ${taskCount} task(s). Delete its tasks first.`);
  }
  await course.deleteOne();
  res.status(204).end();
});