import mongoose from "mongoose";
import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review from "../models/Review.js";

/** Connects Mongoose and builds indexes (including the one-approved-review-per-submission index). */
export async function connectDB(uri) {
  await mongoose.connect(uri);
  await Promise.all([Rubric.init(), Submission.init(), Review.init()]);
  return mongoose.connection;
}
