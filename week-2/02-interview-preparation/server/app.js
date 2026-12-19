import express from "express";
import cors from "cors";
import profiles from "./routes/profiles.js";
import practice from "./routes/practice.js";

/**
 * Builds the Express app without listening. The LLM is injected so tests can
 * pass a stub with an invoke() method instead of the real Gemini model.
 */
export function createApp({ llm, clientOrigin = "http://localhost:5212" }) {
  const app = express();
  app.locals.llm = llm;
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/", (req, res) => res.json({ message: "Interview Preparation API is running" }));
  app.use("/api/profiles", profiles);
  app.use("/api/practice", practice);
  app.use((req, res) => res.status(404).json({ error: "Route not found." }));

  // Central error mapping: input -> 400, missing -> 404, provider -> 502, anything else (DB) -> 500.
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body." });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request body too large." });
    // Client input is fully validated in controllers/validation.js before any DB call, so a
    // Mongoose ValidationError/CastError reaching here is a persistence problem -> 500.
    if (err.name === "BadRequestError") return res.status(400).json({ error: err.message });
    if (err.name === "NotFoundError") return res.status(404).json({ error: err.message });
    if (err.name === "ProviderError") return res.status(502).json({ error: err.message });
    console.error(`[db] request failed: ${err.name ?? "Error"}`);
    res.status(500).json({ error: "A database error occurred. Please try again." });
  });
  return app;
}
