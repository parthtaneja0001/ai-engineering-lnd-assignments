import mongoose from "mongoose";
const taskSchema = new mongoose.Schema({
  title:{type:String,required:true,trim:true,maxlength:500},
  completed:{type:Boolean,default:false}
});
const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true, index: true },
  goalId:{type:mongoose.Schema.Types.ObjectId,ref:"StudyGoal",required:true},
  title:{type:String,required:true,trim:true,maxlength:120},
  generatedPlan:{type:String,default:"",maxlength:50000},
  source:{type:String,enum:["manual","ai"],default:"manual"},
  // Bonus: idempotency key returned by POST /api/plans/preview. A retried or
  // double-clicked confirm with the same previewId returns the same plan.
  previewId:{type:String,immutable:true},
  tasks:[taskSchema]
},{timestamps:true});
// Unique per owner, only for documents that actually have a previewId (manual plans don't).
schema.index(
  { owner: 1, previewId: 1 },
  { unique: true, partialFilterExpression: { previewId: { $type: "string" } } },
);
export default mongoose.model("StudyPlan",schema);
