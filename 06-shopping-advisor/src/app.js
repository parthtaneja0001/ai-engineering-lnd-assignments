import express from "express";
import { validatePromptRequest } from "./validation.js";

/** Builds the Express app. chat(prompt) is injected for testability. */
export function createApp({ chat }) {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/shopping/chat", async (req, res) => {
    const validation = validatePromptRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: "Invalid request.", details: validation.errors });
    }

    try {
      const answer = await chat(validation.value.prompt);
      if (typeof answer !== "string" || answer.trim() === "") throw new Error("Empty answer");
      return res.status(200).json({ response: answer.trim() });
    } catch (err) {
      console.error(`[shopping] Agent failed: ${err?.name ?? "Error"}: ${err?.message ?? err}`);
      return res
        .status(502)
        .json({ error: "The AI shopping advisor could not answer right now. Please try again later." });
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
    console.error(`[shopping] Unexpected error: ${err?.message ?? err}`);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}
