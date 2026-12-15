import express from 'express';
import Course from '../models/Course.js';
import Task from '../models/Task.js';
import HttpError from '../middleware/HttpError.js';
import pick from './pick.js';

// Mounted at /api/courses in app.js, so every path here is relative to that.
const router = express.Router();

const EDITABLE = ['name', 'code'];

// Express 5 forwards rejected promises from async handlers to the error handler,
// so the routes simply throw: there is no try/catch here.
async function findCourseOr404(id) {
  const course = await Course.findById(id); // malformed id -> CastError -> 400
  if (!course) {
    throw new HttpError(404, `Course ${id} not found`);
  }
  return course;
}

router.get('/', async (req, res) => {
  const courses = await Course.find().sort({ code: 1 });
  res.json(courses);
});

router.get('/:id', async (req, res) => {
  const course = await findCourseOr404(req.params.id);
  res.json(course);
});

router.post('/', async (req, res) => {
  const course = await Course.create(pick(req.body, EDITABLE));
  res.status(201).json(course);
});

router.patch('/:id', async (req, res) => {
  const course = await Course.findByIdAndUpdate(req.params.id, pick(req.body, EDITABLE), {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!course) {
    throw new HttpError(404, `Course ${req.params.id} not found`);
  }
  res.json(course);
});

router.delete('/:id', async (req, res) => {
  const course = await findCourseOr404(req.params.id);

  const taskCount = await Task.countDocuments({ course: course._id });
  if (taskCount > 0) {
    throw new HttpError(
      409,
      `Course ${course.code} still has ${taskCount} task(s); delete or move them first`,
    );
  }

  await course.deleteOne();
  res.status(204).end();
});

export default router;
