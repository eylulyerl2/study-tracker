// Inserts a few courses and tasks. It can be run again and again: existing documents are
// found by their natural key (a course by its code, a task by its course and title) and left as they are,
// so a second run creates no duplicates and does not undo changes made in the app.
//
// Without Docker: npm run seed          (loads server/.env with --env-file)
// In Compose:     docker compose exec api node seed.js   (the variables come from Compose)
import mongoose from 'mongoose';
import { config } from './config.js';
import { Course } from './models/Course.js';
import { Task } from './models/Task.js';

const COURSES = [
  { code: 'WEB101', name: 'Web Programming' },
  { code: 'DB201', name: 'Database Management' },
  { code: 'OS301', name: 'Operating Systems' },
];

// [course code, title, status, due date or null]
const TASKS = [
  ['WEB101', 'Read the Express Router documentation', 'done', '2026-12-08'],
  ['WEB101', 'Split app.js and server.js', 'done', '2026-12-10'],
  ['WEB101', 'Write the error handler', 'doing', '2026-12-15'],
  ['WEB101', 'Build the client Docker image', 'todo', '2026-12-18'],
  ['WEB101', 'Write the nginx configuration', 'todo', '2026-12-19'],
  ['WEB101', 'Finish the README', 'todo', '2026-12-21'],
  ['DB201', 'Normalise the term project schema', 'done', '2026-12-05'],
  ['DB201', 'Write the indexing report', 'doing', '2026-12-17'],
  ['DB201', 'Revise transactions for the final', 'todo', '2027-01-10'],
  ['OS301', 'Finish the syscall lab', 'done', '2026-12-09'],
  ['OS301', 'Read the chapter on scheduling', 'todo', null],
  ['OS301', 'Practise shell scripting', 'todo', '2026-12-22'],
];

async function upsert(Model, filter, values) {
  // $setOnInsert only writes when the document is new, so an existing one is not touched at all.
  // Mongoose would otherwise set updatedAt on every run, so the timestamps are written here, on insert only.
  const now = new Date();
  const result = await Model.updateOne(
    filter,
    { $setOnInsert: { ...values, createdAt: now, updatedAt: now } },
    { upsert: true, runValidators: true, timestamps: false }
  );
  return result.upsertedCount;
}

async function seed() {
  await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 5000 });
  console.log(`Connected to MongoDB at ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);

  // The unique index on Course.code must exist, so even two seed runs at once cannot create a duplicate.
  await Promise.all([Course.init(), Task.init()]);

  let newCourses = 0;
  for (const course of COURSES) {
    newCourses += await upsert(Course, { code: course.code }, { name: course.name });
  }

  const courseIds = new Map((await Course.find({ code: { $in: COURSES.map((c) => c.code) } })).map((c) => [c.code, c._id]));

  let newTasks = 0;
  // One after another, so the tasks get increasing createdAt values (the list is sorted by them).
  for (const [code, title, status, dueDate] of TASKS) {
    const course = courseIds.get(code);
    newTasks += await upsert(Task, { course, title }, { status, dueDate: dueDate ? new Date(dueDate) : null });
  }

  const [courseCount, taskCount] = await Promise.all([Course.countDocuments(), Task.countDocuments()]);
  console.log(`Courses: ${newCourses} inserted, ${COURSES.length - newCourses} already there (${courseCount} in the database).`);
  console.log(`Tasks:   ${newTasks} inserted, ${TASKS.length - newTasks} already there (${taskCount} in the database).`);
}

try {
  await seed();
} catch (err) {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}