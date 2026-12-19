import {Router} from "express";
import {listPlans,getPlan,createPlan,updatePlan,deletePlan} from "../controllers/plans.js";
import {previewPlan,confirmPlan,generatePlan} from "../controllers/planner.js";
const router=Router();
router.post("/preview",previewPlan);   // AI draft, no DB write
router.post("/confirm",confirmPlan);   // save approved draft, no model call
router.post("/generate",generatePlan); // legacy one-step generate + save
router.route("/").get(listPlans).post(createPlan);
router.route("/:id").get(getPlan)
.patch(updatePlan)
.delete(deletePlan);
export default router;
