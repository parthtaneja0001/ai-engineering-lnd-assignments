import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import { db } from "../utils/errors.js";
import { validateSubmissionInput } from "../utils/validation.js";

export async function createSubmission(req, res) {
  const input = validateSubmissionInput(req.body); // 400 before any DB lookup
  const rubricExists = await db(() => Rubric.exists({ _id: input.rubricId }), "find rubric");
  if (!rubricExists) return res.status(404).json({ error: "Rubric not found" });
  const submission = await db(() => Submission.create({ ...input, status: "pending" }), "create submission");
  res.status(201).json(submission);
}

export async function listSubmissions(req, res) {
  const submissions = await db(
    () =>
      Submission.find()
        .sort({ createdAt: -1 })
        .populate({ path: "rubricId", select: "title" })
        .lean(),
    "list submissions"
  );
  res.json(submissions);
}
