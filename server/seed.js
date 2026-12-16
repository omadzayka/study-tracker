// Inserts sample courses and tasks. Safe to run any number of times:
// every document is upserted by a natural key (course code / course + title),
// so a second run finds the existing documents instead of creating duplicates.
//
//   Compose:      docker compose exec api node seed.js
//   Development:  npm run seed   (loads server/.env)
import mongoose from 'mongoose';
import config from './config.js';
import Course from './models/Course.js';
import Task from './models/Task.js';

const COURSES = [
  { code: 'WEB101', name: 'Web Programming' },
  { code: 'DB201', name: 'Databases' },
  { code: 'OPS301', name: 'DevOps Basics' },
];

const TASKS = [
  { course: 'WEB101', title: 'Read the Express routing guide', status: 'done' },
  { course: 'WEB101', title: 'Build the tasks page', status: 'doing', dueDays: 3 },
  { course: 'WEB101', title: 'Write the README', status: 'todo', dueDays: 7 },
  { course: 'DB201', title: 'Practise aggregation queries', status: 'todo', dueDays: 5 },
  { course: 'DB201', title: 'Design the course/task schema', status: 'done' },
  { course: 'OPS301', title: 'Write the multi-stage Dockerfile', status: 'doing', dueDays: 2 },
  { course: 'OPS301', title: 'Configure the nginx reverse proxy', status: 'todo', dueDays: 4 },
];

function daysFromNow(days) {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

async function seed() {
  await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 10_000 });
  await Promise.all([Course.init(), Task.init()]);

  const courseIds = {};
  let createdCourses = 0;
  for (const { code, name } of COURSES) {
    const result = await Course.updateOne(
      { code },
      { $setOnInsert: { code, name } },
      { upsert: true, runValidators: true },
    );
    createdCourses += result.upsertedCount;
    courseIds[code] = (await Course.findOne({ code }, { _id: 1 }))._id;
  }

  let createdTasks = 0;
  for (const { course, title, status, dueDays } of TASKS) {
    const doc = { course: courseIds[course], title, status };
    if (dueDays !== undefined) doc.dueDate = daysFromNow(dueDays);
    const result = await Task.updateOne(
      { course: courseIds[course], title },
      { $setOnInsert: doc },
      { upsert: true, runValidators: true },
    );
    createdTasks += result.upsertedCount;
  }

  console.log(
    `Seed finished: ${createdCourses} new course(s), ${createdTasks} new task(s) ` +
      `(${COURSES.length - createdCourses} course(s) and ${TASKS.length - createdTasks} task(s) already existed).`,
  );
}

try {
  await seed();
} catch (err) {
  console.error('Seeding failed:', err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
