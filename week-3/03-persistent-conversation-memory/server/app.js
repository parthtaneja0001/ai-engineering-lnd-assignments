import express from "express";
import { mongoHistoryStore } from "./services/history.service.js";
import { createTutorService } from "./services/tutor.service.js";
import { createTutorController } from "./controllers/tutor.controller.js";
import { createConversationsController } from "./controllers/conversations.controller.js";
import { createTutorRouter } from "./routes/tutor.routes.js";
import { createConversationsRouter } from "./routes/conversations.routes.js";
import { dbState } from "./config/db.js";

/**
 * Builds the Express app WITHOUT listening or connecting. The model is injected so
 * tests can stub it; the history store defaults to MongoDB (tests may stub it to
 * simulate database failures).
 */
export function createApp({ llm, store = mongoHistoryStore, tracePreview = true, faultInjection = false, log = console.log }) {
  const tutor = createTutorService({ llm, store, tracePreview, log });
  const tutorController = createTutorController({ tutor, store, faultInjection });
  const conversationsController = createConversationsController({ store });

  const app = express();
  app.use(express.json({ limit: "32kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok", database: dbState() }));
  app.use("/api/tutor", createTutorRouter(tutorController));
  app.use("/api/conversations", createConversationsRouter(conversationsController));

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Request body must be valid JSON." });
    if (err?.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
    console.error(`[app] unexpected error: ${err?.name ?? "Error"}`);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
