/**
 * Seeds the three synthetic profiles used in the acceptance tests (idempotent: upsert by role + level).
 * Usage: npm run seed
 */
import mongoose from "mongoose";
import { loadConfig } from "../config/env.js";
import InterviewProfile from "../models/InterviewProfile.js";

export const SEED_PROFILES = [
  { role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React", "browser APIs"] },
  { role: "Frontend Developer", experienceLevel: "Beginner", topics: ["JavaScript", "React", "browser APIs"] },
  { role: "Frontend Developer", experienceLevel: "Advanced", topics: ["JavaScript", "React", "browser APIs"] },
];

const { mongoUri } = loadConfig();
await mongoose.connect(mongoUri);
for (const p of SEED_PROFILES) {
  const doc = await InterviewProfile.findOneAndUpdate(
    { role: p.role, experienceLevel: p.experienceLevel },
    { $set: { topics: p.topics } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`seeded ${doc._id} ${doc.role} (${doc.experienceLevel}): ${doc.topics.join(", ")}`);
}
const all = await InterviewProfile.find({ role: "Frontend Developer" }).sort({ experienceLevel: 1 }).lean();
console.log(`Query check: ${all.length} Frontend Developer profile(s) -> ${all.map((p) => p.experienceLevel).join(", ")}`);
await mongoose.disconnect();
