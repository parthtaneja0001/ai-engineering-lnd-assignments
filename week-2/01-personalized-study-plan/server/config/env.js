import "dotenv/config";

// Central place for environment-driven settings. Keys are never logged.
export const PORT = Number(process.env.PORT) || 4201;
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5211";
export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
