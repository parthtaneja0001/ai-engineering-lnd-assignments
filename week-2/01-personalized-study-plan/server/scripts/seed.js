// Seeds synthetic data into MONGO_URI (default local w2_studypilot).
// Usage: npm run seed   (also called by npm run acceptance before each phase)
import "dotenv/config";
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";
import { User, Session } from "../models/User.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { hashPassword } from "../services/auth.service.js";

export const SEED_USER = { email: "learner@studypilot.example", password: "synthetic-pass-2026" };
export const SYNTHETIC_DOMAIN = /@studypilot\.example$/;

/** Midnight UTC `offset` calendar days from today (UTC). */
export function utcDateFromToday(offset, now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
}

export const SEED_GOALS = [
  // Starter data from the assignment.
  { key: "react", subject: "React", topics: ["Hooks", "Routing", "Redux"], offset: 4, hoursPerDay: 1.5, proficiency: "Beginner" },
  // Extra goals for acceptance rows.
  { key: "today", subject: "TypeScript Sprint", topics: ["Types", "Generics"], offset: 0, hoursPerDay: 2, proficiency: "Intermediate" },
  { key: "past", subject: "Node.js Streams", topics: ["Readable", "Writable"], offset: -1, hoursPerDay: 1, proficiency: "Beginner" },
  { key: "tooLong", subject: "Data Structures", topics: ["Arrays", "Trees", "Graphs"], offset: 30, hoursPerDay: 1, proficiency: "Beginner" },
];

/** Reset synthetic users/data and create the seed user + goals. Requires an open connection. */
export async function seed() {
  const synthetic = await User.find({ email: SYNTHETIC_DOMAIN }).select("_id");
  const ids = synthetic.map((u) => u._id);
  await Promise.all([
    StudyPlan.deleteMany({ owner: { $in: ids } }),
    StudyGoal.deleteMany({ owner: { $in: ids } }),
    Session.deleteMany({ user: { $in: ids } }),
  ]);
  await User.deleteMany({ _id: { $in: ids } });
  const user = await User.create({ email: SEED_USER.email, passwordHash: await hashPassword(SEED_USER.password) });
  const goals = {};
  for (const { key, offset, ...fields } of SEED_GOALS) {
    goals[key] = await StudyGoal.create({ ...fields, owner: user._id, deadline: utcDateFromToday(offset) });
  }
  return { user, goals };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([User.init(), StudyPlan.init()]);
  const { user, goals } = await seed();
  console.log(`Seeded ${mongoose.connection.name}: user ${user.email} (password: ${SEED_USER.password})`);
  for (const [key, g] of Object.entries(goals)) {
    console.log(`  ${key.padEnd(8)} ${g.id}  ${g.subject}  deadline ${g.deadline.toISOString().slice(0, 10)}  ${g.hoursPerDay} h/day  ${g.proficiency}`);
  }
  await mongoose.disconnect();
}
