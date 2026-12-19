import express from "express";
import { createMemory } from "./services/memory/index.js";
import { createTutorService } from "./services/tutor.service.js";
import { createTutorController } from "./controllers/tutor.controller.js";
import { createTutorRouter } from "./routes/tutor.routes.js";

/**
 * Builds the Express app WITHOUT listening. The model and memory store are
 * injected so tests can use a stub model and a fresh memory per test.
 */
export function createApp({
  llm,
  memoryMode = "map",
  memory = createMemory(memoryMode),
  tracePreview = true,
  faultInjection = false,
  log = console.log,
}) {
  const tutor = createTutorService({ llm, memory, tracePreview, log });
  const controller = createTutorController({ tutor, faultInjection });

  const app = express();
  app.use(express.json({ limit: "32kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok", memoryMode: tutor.mode, ...tutor.stats() }));
  app.use("/api/tutor", createTutorRouter(controller));

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Request body must be valid JSON." });
    if (err?.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
    console.error(`[tutor] unexpected error: ${err?.name ?? "Error"}`);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
