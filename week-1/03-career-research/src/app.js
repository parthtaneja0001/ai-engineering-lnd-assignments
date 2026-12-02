import express from "express";
import { validateCareerRequest } from "./validation.js";

/**
 * Builds the Express app. The analyze function is injected so the HTTP layer
 * can be tested without calling the real agent.
 */
export function createApp({ analyze }) {
  const app = express();
  app.use(express.json({ limit: "20kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/career/analyze", async (req, res) => {
    const validation = validateCareerRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: "Invalid request.", details: validation.errors });
    }

    try {
      const answer = await analyze(validation.value);
      if (typeof answer !== "string" || answer.trim() === "") {
        throw new Error("Empty answer");
      }
      return res.status(200).json({ response: answer.trim() });
    } catch (err) {
      console.error(`[career] Agent failed: ${err?.name ?? "Error"}: ${err?.message ?? err}`);
      return res
        .status(502)
        .json({ error: "The AI research service could not complete the analysis. Please try again later." });
    }
  });

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found." });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON." });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large." });
    }
    console.error(`[career] Unexpected error: ${err?.message ?? err}`);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
