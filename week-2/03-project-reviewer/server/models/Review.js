import mongoose from "mongoose";
import { LIMITS } from "../utils/limits.js";

export const REVIEW_STATUSES = ["draft", "approved"];

const reviewSchema = new mongoose.Schema(
  {
    submissionId: { type: mongoose.Schema.Types.ObjectId, ref: "Submission", required: true, index: true },
    // AI output. Written once when the draft is generated and never modified afterwards.
    draftFeedback: { type: String, required: true, maxlength: LIMITS.draftFeedback },
    // Instructor-approved text. Stays null until the explicit approve action.
    finalFeedback: { type: String, default: null, maxlength: LIMITS.finalFeedback },
    status: { type: String, enum: REVIEW_STATUSES, default: "draft" },
    approvedAt: { type: Date, default: null },
    model: { type: String, default: "" },
  },
  { timestamps: true }
);

// At most ONE approved review per submission. Enforced by MongoDB, so two concurrent
// approvals of different drafts for the same submission cannot both succeed.
reviewSchema.index(
  { submissionId: 1 },
  { unique: true, partialFilterExpression: { status: "approved" }, name: "one_approved_review_per_submission" }
);

export default mongoose.model("Review", reviewSchema);
