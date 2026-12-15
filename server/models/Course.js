import mongoose from 'mongoose';
import toJSON from './toJSON.js';

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [2, 'name must be at least 2 characters'],
      maxlength: [80, 'name must be at most 80 characters'],
    },
    code: {
      type: String,
      required: [true, 'code is required'],
      trim: true,
      uppercase: true,
      unique: true, // creates a unique index: duplicates fail with error code 11000
    },
  },
  { timestamps: true, toJSON, strict: true },
);

const Course = mongoose.model('Course', courseSchema);

export default Course;