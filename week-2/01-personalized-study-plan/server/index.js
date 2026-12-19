import "dotenv/config";
import { PORT, GEMINI_MODEL } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";
import { User, Session } from "./models/User.js";
import StudyPlan from "./models/StudyPlan.js";
import { llm } from "./services/llm.service.js";

// Documented fault injection for acceptance evidence (never in production):
//   PLANNER_FAULT=empty  -> the model "returns" an empty answer (HTTP 502 expected)
// For a real provider failure start with GEMINI_MODEL=nonexistent-model instead.
let model = llm;
if (process.env.PLANNER_FAULT === "empty" && process.env.NODE_ENV !== "production") {
  console.warn("[fault] PLANNER_FAULT=empty: planner model returns empty text");
  model = { invoke: async () => ({ text: "   ", content: "   " }) };
}

try {
  await connectDB();
  await Promise.all([User.init(), Session.init(), StudyPlan.init()]);
  createApp({ llm: model }).listen(PORT, () =>
    console.log(`API listening on ${PORT} (model: ${GEMINI_MODEL})`),
  );
} catch (err) {
  console.error("Database startup failed:", err.name);
  process.exit(1);
}
