import mongoose from "mongoose";

export const RUBRICS = ["conceptual", "coding"];
export const REVIEW_LIMITS = { question: 1000, answer: 5000 };

const answerReviewSchema = new mongoose.Schema({
  profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
  rubric: { type: String, enum: RUBRICS, default: "conceptual" },
  question: { type: String, required: true, trim: true, minlength: 1, maxlength: REVIEW_LIMITS.question },
  answer: { type: String, required: true, trim: true, minlength: 1, maxlength: REVIEW_LIMITS.answer },
  verdict: { type: String, trim: true, maxlength: 40 },
  feedback: { type: String, required: true, trim: true, minlength: 1, maxlength: 10000 },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("AnswerReview", answerReviewSchema);
