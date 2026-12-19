import { Router } from "express";
import { generatePractice, reviewPractice } from "../controllers/practice.js";

const router = Router();
router.post("/generate", generatePractice);
router.post("/review", reviewPractice);
export default router;
