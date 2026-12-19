import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";
import Review from "../models/Review.js";
import { db } from "../utils/errors.js";
import { assertObjectId, validateApproveInput } from "../utils/validation.js";
import { generateDraftFeedback } from "../services/review.service.js";

const isDuplicateKey = (err) => err?.cause?.code === 11000 || err?.code === 11000;

/**
 * POST /api/submissions/:id/reviews
 * Fetches the saved submission and its rubric, asks the model for a draft, and
 * persists a NEW draft Review only after the model succeeds. Approved reviews are
 * never touched, so this can be called again to get a comparison draft (bonus).
 */
export function generateReview({ llm, modelName }) {
  return async function (req, res) {
    const submissionId = assertObjectId(req.params.id, "submission id");
    const submission = await db(() => Submission.findById(submissionId).lean(), "find submission");
    if (!submission) return res.status(404).json({ error: "Submission not found" });
    const rubric = await db(() => Rubric.findById(submission.rubricId).lean(), "find rubric");
    if (!rubric) return res.status(404).json({ error: "Rubric not found" });

    // Provider errors throw ProviderError (-> 502) here, before any write.
    const draftFeedback = await generateDraftFeedback(llm, { rubric, submission });
    console.log(`[review] draft generated submission=${submissionId} model=${modelName} chars=${draftFeedback.length}`);

    const review = await db(
      () => Review.create({ submissionId, draftFeedback, status: "draft", finalFeedback: null, model: modelName }),
      "create review"
    );
    res.status(201).json(review);
  };
}

/** GET /api/submissions/:id/reviews — drafts and approved reviews, newest first. */
export async function listReviews(req, res) {
  const submissionId = assertObjectId(req.params.id, "submission id");
  const exists = await db(() => Submission.exists({ _id: submissionId }), "find submission");
  if (!exists) return res.status(404).json({ error: "Submission not found" });
  const reviews = await db(() => Review.find({ submissionId }).sort({ createdAt: -1, _id: -1 }).lean(), "list reviews");
  res.json(reviews);
}

/**
 * PATCH /api/reviews/:id/approve  { finalFeedback }
 * State transition draft -> approved, enforced by JavaScript + MongoDB (not the model):
 *  - 400 blank finalFeedback / bad id (before any lookup)
 *  - 404 unknown review
 *  - 409 review already approved, or another review of the same submission is approved
 *  - conditional atomic update { _id, status: "draft" } so concurrent requests cannot double-approve;
 *    a partial unique index guarantees one approved review per submission.
 */
export async function approveReview(req, res) {
  const reviewId = assertObjectId(req.params.id, "review id");
  const { finalFeedback } = validateApproveInput(req.body);

  const review = await db(() => Review.findById(reviewId).lean(), "find review");
  if (!review) return res.status(404).json({ error: "Review not found" });

  if (review.status === "approved") {
    // Self-heal the submission status in case an earlier request failed after approving.
    await db(() => Submission.updateOne({ _id: review.submissionId }, { status: "reviewed" }), "update submission");
    return res.status(409).json({ error: "Review is already approved" });
  }

  const otherApproved = await db(
    () => Review.exists({ submissionId: review.submissionId, status: "approved" }),
    "check approved review"
  );
  if (otherApproved) {
    return res.status(409).json({ error: "This submission already has an approved review; other drafts stay as drafts" });
  }

  let approved;
  try {
    approved = await db(
      () =>
        Review.findOneAndUpdate(
          { _id: reviewId, status: "draft" },
          { $set: { status: "approved", finalFeedback, approvedAt: new Date() } },
          { new: true, runValidators: true }
        ).lean(),
      "approve review"
    );
  } catch (err) {
    if (isDuplicateKey(err)) {
      return res.status(409).json({ error: "This submission already has an approved review; other drafts stay as drafts" });
    }
    throw err;
  }
  if (!approved) return res.status(409).json({ error: "Review is already approved" }); // lost a race

  await db(() => Submission.updateOne({ _id: approved.submissionId }, { status: "reviewed" }), "update submission");
  res.json(approved);
}
