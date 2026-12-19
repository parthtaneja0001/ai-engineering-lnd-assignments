import Rubric from "../models/Rubric.js";
import { db } from "../utils/errors.js";
import { validateRubricInput } from "../utils/validation.js";

export async function createRubric(req, res) {
  const input = validateRubricInput(req.body);
  const rubric = await db(() => Rubric.create(input), "create rubric");
  res.status(201).json(rubric);
}

export async function listRubrics(req, res) {
  res.json(await db(() => Rubric.find().sort({ createdAt: -1 }).lean(), "list rubrics"));
}
