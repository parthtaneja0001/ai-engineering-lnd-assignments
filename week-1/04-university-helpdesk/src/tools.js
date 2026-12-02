import { tool } from "langchain";
import * as z from "zod";
import { AVAILABLE_TOPICS, getUniversityInformation } from "./lookup.js";

/**
 * Custom LangChain tool wrapping the plain JavaScript lookup.
 * The model only sees the name, description and schema; LangChain runs the
 * callback on this server when the model requests it.
 */
export const universityInformationTool = tool(
  async ({ topic }) => {
    const result = getUniversityInformation(topic);
    console.log(
      `[tool] get_university_information executed: topic="${topic}" → ${
        result.found ? `found "${result.topic}"` : "not found"
      }`
    );
    return JSON.stringify(result);
  },
  {
    name: "get_university_information",
    description:
      "Retrieves the official university policy or information for ONE topic from the internal university database. " +
      `Known topics: ${AVAILABLE_TOPICS.join(", ")}. ` +
      "Call it once per topic; for questions about several topics, call it several times. " +
      "Returns found=false when the database has no information on the topic.",
    schema: z.object({
      topic: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .describe(
          `The single topic to look up, preferably one of: ${AVAILABLE_TOPICS.join(", ")}. Use a short keyword such as "library" or "fees".`
        ),
    }),
  }
);
