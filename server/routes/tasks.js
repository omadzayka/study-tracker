import express from 'express';
import Task, { STATUSES } from '../models/Task.js';
import Course from '../models/Course.js';
import HttpError from '../middleware/HttpError.js';
import pick from './pick.js';

// Mounted at /api/tasks in app.js, so every path here is relative to that.
const router = express.Router();

const CREATABLE = ['title', 'course', 'status', 'dueDate'];
const EDITABLE = ['title', 'status', 'dueDate']; // a task cannot move to another course
const COURSE_FIELDS = 'name code';
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const OBJECT_ID = /^[0-9a-f]{24}$/i;

// Parse ?page / ?limit: a positive integer within bounds, or a 400.
function parsePositiveInt(raw, name, fallback, max = Number.MAX_SAFE_INTEGER) {
  if (raw === undefined) return fallback;
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    const range = max === Number.MAX_SAFE_INTEGER ? 'a positive integer' : `an integer from 1 to ${max}`;
    throw new HttpError(400, 'Invalid query parameter', [
      { field: name, message: `${name} must be ${range}` },
    ]);
  }
  return value;
}

function parseListQuery(query) {
  const filter = {};
  const details = [];

  if (query.status !== undefined) {
    if (typeof query.status !== 'string' || !STATUSES.includes(query.status)) {
      details.push({ field: 'status', message: `status must be one of: ${STATUSES.join(', ')}` });
    } else {
      filter.status = query.status;
    }
  }

  if (query.course !== undefined) {
    if (typeof query.course !== 'string' || !OBJECT_ID.test(query.course)) {
      details.push({ field: 'course', message: 'course must be a valid id' });
    } else {
      filter.course = query.course;
    }
  }

  if (details.length > 0) {
    throw new HttpError(400, 'Invalid query parameter', details);
  }

  const page = parsePositiveInt(query.page, 'page', 1);
  const limit = parsePositiveInt(query.limit, 'limit', DEFAULT_LIMIT, MAX_LIMIT);
  return { filter, page, limit };
}

router.get('/', async (req, res) => {
  const { filter, page, limit } = parseListQuery(req.query);

  const [items, total] = await Promise.all([
    Task.find(filter)
      .sort({ createdAt: -1, _id: -1 }) // _id breaks ties so pages never overlap
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('course', COURSE_FIELDS),
    Task.countDocuments(filter),
  ]);
