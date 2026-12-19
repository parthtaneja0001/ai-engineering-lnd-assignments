import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { CLIENT_ORIGIN } from "./config/env.js";
import goals from "./routes/goals.js";
import plans from "./routes/plans.js";
import ai from "./routes/ai.js";
import auth, { apiGuard, requireUser } from "./routes/auth.js";

/**
 * Build the StudyPilot Express app without listening or connecting to MongoDB.
 * @param {object} [options]
 * @param {{ invoke: Function }} [options.llm] LangChain chat model (tests pass a stub)
 * @param {() => Date} [options.now] clock override (tests only)
 */
export function createApp({ llm, now } = {}) {
  const app = express();
  if (llm) app.locals.llm = llm;
  if (now) app.locals.now = now;
  app.use(cors({ credentials: true, origin: CLIENT_ORIGIN }));
  app.use(express.json({ limit: "100kb" }));
  app.get("/", (req, res) => res.json({ message: "StudyPilot API is running" }));
  app.use("/api", cookieParser(), apiGuard);
  app.use("/api/auth", auth);
  app.use("/api", requireUser);
  app.use("/api/goals", goals);
  app.use("/api/plans", plans);
  app.use("/api/ai", ai);
  app.use((req, res) => res.status(404).json({ error: "Route not found" }));
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body" });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
    if (err.name === "ValidationError" || err.name === "CastError" || err.status === 400)
      return res.status(400).json({ error: err.message });
    console.error(err.name);
    res.status(500).json({ error: "Server error" });
  });
  return app;
}
