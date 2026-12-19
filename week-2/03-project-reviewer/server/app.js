import express from "express";
import cors from "cors";
import { createApiRouter } from "./routes/index.js";

/** Builds the Express app WITHOUT listening. The LLM is injected so tests can stub it. */
export function createApp({ llm, modelName = "unknown", clientOrigin = "http://localhost:5213", logRequests = false } = {}) {
  if (!llm || typeof llm.invoke !== "function") throw new Error("createApp requires an llm with invoke()");
  const app = express();
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: "100kb" }));

  if (logRequests) {
    app.use((req, res, next) => {
      const started = Date.now();
      res.on("finish", () => console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - started} ms)`));
      next();
    });
  }

  app.use("/api", createApiRouter({ llm, modelName }));
  app.use((req, res) => res.status(404).json({ error: "Route not found" }));

  // Central error handler: classifies errors explicitly; never leaks provider/DB details.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body" });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
    if (err.name === "RequestValidationError") return res.status(400).json({ error: err.message });
    if (err.name === "ProviderError") {
      console.error(`[provider] ${err.message}${err.cause ? ` (${err.cause.name ?? "Error"})` : ""}`);
      return res.status(502).json({ error: "The AI review service is unavailable. No review was created; please try again." });
    }
    if (err.name === "DatabaseError") {
      console.error(`[database] ${err.message}${err.cause ? ` (${err.cause.name ?? "Error"})` : ""}`);
      return res.status(500).json({ error: "Database error" });
    }
    console.error(`[server] unexpected ${err.name}`);
    res.status(500).json({ error: "Server error" });
  });
  return app;
}
