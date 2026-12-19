/**
 * Seeds the local database with the mock rubric and three synthetic submissions.
 * Usage: npm run seed            (adds the mock rubric + submissions if the rubric title is not present)
 *        npm run seed -- --reset (clears rubrics, submissions and reviews first)
 */
import mongoose from "mongoose";
import { loadConfig } from "../config/env.js";
import { connectDB } from "../config/db.js";
import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review from "../models/Review.js";
import { MOCK_RUBRIC, SUBMISSIONS } from "./fixtures.js";

const { mongoUri } = loadConfig();
await connectDB(mongoUri);
try {
  if (process.argv.includes("--reset")) {
    await Promise.all([Rubric.deleteMany({}), Submission.deleteMany({}), Review.deleteMany({})]);
    console.log("Cleared rubrics, submissions and reviews.");
  }
  if (await Rubric.exists({ title: MOCK_RUBRIC.title })) {
    console.log(`"${MOCK_RUBRIC.title}" already seeded. Use --reset to start over.`);
  } else {
    const rubric = await Rubric.create(MOCK_RUBRIC);
    const subs = await Submission.insertMany(
      Object.values(SUBMISSIONS).map((s) => ({ ...s, rubricId: rubric._id, status: "pending" }))
    );
    console.log(`Seeded rubric ${rubric._id} and ${subs.length} submissions:`);
    for (const s of subs) console.log(`  ${s._id}  ${s.projectName}`);
  }
} finally {
  await mongoose.disconnect();
}
