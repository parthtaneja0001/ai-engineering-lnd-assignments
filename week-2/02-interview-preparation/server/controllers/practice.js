import InterviewProfile from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import AnswerReview from "../models/AnswerReview.js";
import { NotFoundError } from "../services/errors.js";
import { generateQuestions, reviewAnswer } from "../services/interview.service.js";
import { validateGenerateInput, validateReviewInput } from "./validation.js";

/** Order: validate input (400) -> load saved profile (404) -> call model (502) -> save (500). */
export async function generatePractice(req, res) {
  const { profileId, questionCount } = validateGenerateInput(req);
  const profile = await InterviewProfile.findById(profileId).lean();
  if (!profile) throw new NotFoundError("Interview profile not found.");

  const questionsText = await generateQuestions(req.app.locals.llm, profile, questionCount);
  const practiceSet = await PracticeSet.create({ profileId, questionCount, questionsText });
  res.status(201).json(practiceSet);
}

export async function reviewPractice(req, res) {
  const { profileId, question, answer, rubric } = validateReviewInput(req);
  const profile = await InterviewProfile.findById(profileId).lean();
  if (!profile) throw new NotFoundError("Interview profile not found.");

  const { verdict, feedback } = await reviewAnswer(req.app.locals.llm, profile, { question, answer, rubric });
  const review = await AnswerReview.create({ profileId, rubric, question, answer, verdict, feedback });
  res.status(201).json(review);
}
