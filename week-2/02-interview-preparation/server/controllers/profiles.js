import InterviewProfile from "../models/InterviewProfile.js";
import AnswerReview from "../models/AnswerReview.js";
import PracticeSet from "../models/PracticeSet.js";
import { NotFoundError } from "../services/errors.js";
import { validateObjectId, validateProfileInput } from "./validation.js";

export async function createProfile(req, res) {
  const data = validateProfileInput(req);
  const profile = await InterviewProfile.create(data);
  res.status(201).json(profile);
}

export async function listProfiles(req, res) {
  res.json(await InterviewProfile.find().sort({ createdAt: -1 }).lean());
}

async function requireProfile(id) {
  validateObjectId(id, "id");
  if (!(await InterviewProfile.exists({ _id: id }))) throw new NotFoundError("Interview profile not found.");
}

export async function listReviews(req, res) {
  await requireProfile(req.params.id);
  res.json(await AnswerReview.find({ profileId: req.params.id }).sort({ createdAt: -1, _id: -1 }).lean());
}

/** Extra (not required by the spec): saved practice sets, so questions also survive refresh. */
export async function listPracticeSets(req, res) {
  await requireProfile(req.params.id);
  res.json(await PracticeSet.find({ profileId: req.params.id }).sort({ createdAt: -1, _id: -1 }).lean());
}
