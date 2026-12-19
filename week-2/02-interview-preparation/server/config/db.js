import mongoose from "mongoose";
import InterviewProfile from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";

export async function connectDB(uri) {
  await mongoose.connect(uri);
  // Build indexes up front so the first request does not race index creation.
  await Promise.all([InterviewProfile.init(), PracticeSet.init(), AnswerReview.init()]);
  console.log("MongoDB connected:", mongoose.connection.name);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
