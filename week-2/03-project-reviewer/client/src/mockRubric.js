// Prefilled synthetic rubric (same content as server/scripts/fixtures.js).
export const MOCK_RUBRIC = {
  title: "Week 2 Task API - Mock Rubric",
  assignmentInstructions:
    "Build a small Express + MongoDB REST API for a task list. Required: POST /api/tasks creates a task (title required, 1-120 chars; optional dueDate in the future), GET /api/tasks lists tasks, PATCH /api/tasks/:id/complete marks a task complete. Invalid input must return 400, unknown ids 404, and unexpected failures 500 without leaking internals. Keep routes, controllers, models and validation in separate modules.",
  criteria: [
    { name: "Functionality", description: "The required endpoints exist and behave as specified (create, list, complete)." },
    { name: "Validation", description: "Request input (title length, dueDate, ids) is validated before any database write, with clear 400 responses." },
    { name: "Error handling", description: "Unknown ids return 404, unexpected errors return 500 with a generic message, and errors do not leak stack traces or internals." },
    { name: "Code organization", description: "Routes, controllers, models and validation are separated into readable, reusable modules with clear names." },
  ],
};
