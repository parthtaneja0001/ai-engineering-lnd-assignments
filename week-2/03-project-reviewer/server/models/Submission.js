import mongoose from "mongoose";
import { LIMITS } from "../utils/limits.js";

export const SUBMISSION_STATUSES = ["pending", "reviewed"];

const submissionSchema = new mongoose.Schema(
  {
    rubricId: { type: mongoose.Schema.Types.ObjectId, ref: "Rubric", required: true, index: true },
    projectName: { type: String, required: true, trim: true, maxlength: LIMITS.projectName },
    summary: { type: String, required: true, trim: true, maxlength: LIMITS.summary },
    // Optional: a submission may be summary-only.
    codeExcerpt: { type: String, default: "", maxlength: LIMITS.codeExcerpt },
    status: { type: String, enum: SUBMISSION_STATUSES, default: "pending" },
  },
  { timestamps: true }
);

export default mongoose.model("Submission", submissionSchema);
