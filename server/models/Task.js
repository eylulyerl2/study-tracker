import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

export const STATUSES = ['todo', 'doing', 'done'];

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must not be empty'],
      maxlength: [120, 'title must be at most 120 characters long'],
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'course is required'],
      // Replaces Mongoose's own "Cast to ObjectId failed ..." text.
      cast: 'course must be a valid id',
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: `status must be one of: ${STATUSES.join(', ')}` },
      default: 'todo',
    },
    dueDate: {
      type: Date,
      default: null,
      cast: 'dueDate must be a valid date',
    },
  },
  {
    timestamps: true,
    strict: true,
    toJSON: toJSONOptions,
  }
);

// Serves the list of one course's tasks (newest first) and the "does this course still have tasks?" check.
taskSchema.index({ course: 1, createdAt: -1 });

export const Task = mongoose.model('Task', taskSchema);