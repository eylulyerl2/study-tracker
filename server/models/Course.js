import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [2, 'name must be at least 2 characters long'],
      maxlength: [80, 'name must be at most 80 characters long'],
    },
    code: {
      type: String,
      required: [true, 'code is required'],
      trim: true,
      // Stored in upper case, so "web101" and "WEB101" are the same code for the unique index.
      uppercase: true,
      unique: true,
    },
  },
  {
    timestamps: true,
    // Fields that are not in the schema (id, owner, anything else) are never stored.
    strict: true,
    toJSON: toJSONOptions,
  }
);

export const Course = mongoose.model('Course', courseSchema);