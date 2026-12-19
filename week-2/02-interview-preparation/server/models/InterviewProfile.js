import mongoose from "mongoose";

export const EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];
export const LIMITS = { role: 100, topic: 60, topics: 12 };

const interviewProfileSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true, minlength: 2, maxlength: LIMITS.role },
    experienceLevel: { type: String, required: true, enum: EXPERIENCE_LEVELS },
    topics: {
      type: [{ type: String, trim: true, minlength: 1, maxlength: LIMITS.topic }],
      validate: [
        { validator: (v) => Array.isArray(v) && v.length > 0, message: "topics must contain at least one topic" },
        { validator: (v) => v.length <= LIMITS.topics, message: `topics can contain at most ${LIMITS.topics} entries` },
      ],
    },
  },
  { timestamps: true }
);

export default mongoose.model("InterviewProfile", interviewProfileSchema);
