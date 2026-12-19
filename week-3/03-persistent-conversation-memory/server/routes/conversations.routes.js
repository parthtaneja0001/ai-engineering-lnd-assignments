import { Router } from "express";

export function createConversationsRouter(controller) {
  const router = Router();
  router.get("/", controller.list);
  router.get("/:id/messages", controller.messages);
  return router;
}
