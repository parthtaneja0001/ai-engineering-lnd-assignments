/**
 * Step 4 of the guide: test the tool on its own, without any AI.
 * Run: npm run tool:demo
 */
import { universityInformationTool } from "../src/tools.js";

console.log("1) Valid topic:");
console.log(await universityInformationTool.invoke({ topic: "library" }));

console.log("\n2) Paraphrased topic:");
console.log(await universityInformationTool.invoke({ topic: "  End-Term Exams " }));

console.log("\n3) Unknown topic:");
console.log(await universityInformationTool.invoke({ topic: "hostel wifi password" }));

console.log("\n4) Invalid argument type (Zod should reject it):");
try {
  await universityInformationTool.invoke({ topic: 42 });
} catch (err) {
  console.log(`Rejected by schema validation: ${err.name}`);
}
