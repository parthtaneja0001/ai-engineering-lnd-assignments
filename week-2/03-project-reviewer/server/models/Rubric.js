import mongoose from "mongoose";
import { LIMITS } from "../utils/limits.js";

const criterionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: LIMITS.criterionName },
    description: { type: String, required: true, trim: true, maxlength: LIMITS.criterionDescription },
  },
  { _id: false }
);

const rubricSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: LIMITS.rubricTitle },
    criteria: {
      type: [criterionSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0 && v.length <= LIMITS.criteriaMax,
        message: `criteria must contain 1-${LIMITS.criteriaMax} items`,
      },
    },
    assignmentInstructions: {
      type: String,
      required: true,
      trim: true,
      maxlength: LIMITS.assignmentInstructions,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Rubric", rubricSchema);
