import { Router } from "express";

export function createTutorRouter(controller) {
  const router = Router();
  router.post("/chat", controller.chat);
  router.delete("/conversations/:id", controller.remove);
  return router;
}
