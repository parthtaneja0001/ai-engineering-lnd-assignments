export const ENDPOINT = "/career/analyze";
export const DEFAULT_PORT = 3003;

/*
 * To demonstrate the "Search failure" scenario, restart the server with an
 * invalid Tavily key (TAVILY_API_KEY=invalid npm start) and send any valid
 * request: the response starts with a search disclosure and contains no links.
 */
export const CASES = [
  {
    name: "Frontend role, React skills",
    body: { targetRole: "Frontend Developer", currentSkills: ["HTML", "CSS", "JavaScript", "React"], experienceLevel: "Fresher", location: "India" },
    expectStatus: 200,
    expected: "Frontend-specific requirements and roadmap with retrieved source URLs.",
  },
  {
    name: "Backend role, Node.js skills",
    body: { targetRole: "Backend Developer", currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"], experienceLevel: "Fresher", location: "India" },
    expectStatus: 200,
    expected: "Backend-specific roadmap; strengths include Node.js/Express.",
  },
  {
    name: "AI Engineer, no AI skills",
    body: { targetRole: "AI Engineer", currentSkills: [], experienceLevel: "Fresher", location: "India" },
    expectStatus: 200,
    expected: "Beginner-friendly plan starting from fundamentals.",
  },
  {
    name: "Different target location",
    body: { targetRole: "Backend Developer", currentSkills: ["Java", "Spring Boot"], experienceLevel: "Junior (1 year)", location: "Berlin, Germany" },
    expectStatus: 200,
    expected: "Research and sources relevant to Berlin/Germany.",
  },
  {
    name: "Bonus: weeksAvailable = 8",
    body: { targetRole: "Data Analyst", currentSkills: ["Excel", "SQL"], experienceLevel: "Fresher", location: "Bengaluru, India", weeksAvailable: 8 },
    expectStatus: 200,
    expected: "Roadmap adapted to 8 weeks.",
  },
  {
    name: "Missing target role",
    body: { currentSkills: ["JavaScript"], experienceLevel: "Fresher", location: "India" },
    expectStatus: 400,
    expected: "HTTP 400: targetRole is required.",
  },
  {
    name: "currentSkills is not an array of strings",
    body: { targetRole: "Backend Developer", currentSkills: "Node.js", experienceLevel: "Fresher", location: "India" },
    expectStatus: 400,
    expected: "HTTP 400: currentSkills must be an array of strings.",
  },
];
