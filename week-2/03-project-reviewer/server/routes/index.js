import { Router } from "express";
import { createRubric, listRubrics } from "../controllers/rubrics.js";
import { createSubmission, listSubmissions } from "../controllers/submissions.js";
import { approveReview, generateReview, listReviews } from "../controllers/reviews.js";

export function createApiRouter({ llm, modelName }) {
  const router = Router();
  router.get("/health", (req, res) => res.json({ ok: true }));
  router.get("/rubrics", listRubrics);
  router.post("/rubrics", createRubric);
  router.get("/submissions", listSubmissions);
  router.post("/submissions", createSubmission);
  router.post("/submissions/:id/reviews", generateReview({ llm, modelName }));
  router.get("/submissions/:id/reviews", listReviews);
  router.patch("/reviews/:id/approve", approveReview);
  return router;
}
