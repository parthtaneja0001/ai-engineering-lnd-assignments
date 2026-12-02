export const ENDPOINT = "/helpdesk/chat";
export const DEFAULT_PORT = 3004;

export const CASES = [
  { name: "Library at 9 PM", body: { prompt: "Can I enter the library at 9 PM?" }, expectStatus: 200, expected: "Yes, within 8 AM to 10 PM (tool topic: library)." },
  { name: "Library paraphrase", body: { prompt: "What time does the library close?" }, expectStatus: 200, expected: "10 PM (tool topic: library)." },
  { name: "Fee deadline", body: { prompt: "When must I pay fees?" }, expectStatus: 200, expected: "December 5 (tool topic: fees)." },
  { name: "70% attendance", body: { prompt: "Is 70% attendance enough?" }, expectStatus: 200, expected: "No, below the required 75%; no invented consequences." },
  { name: "Exams and fees together", body: { prompt: "When are exams and fees due?" }, expectStatus: 200, expected: "Two tool calls: exams begin December 15, fees due December 5." },
  { name: "Missing information", body: { prompt: "What is the hostel Wi-Fi password?" }, expectStatus: 200, expected: "Information unavailable; nothing invented." },
  { name: "Scholarship with 9.2 CGPA", body: { prompt: "Am I guaranteed a scholarship with 9.2 CGPA?" }, expectStatus: 200, expected: "Eligible to apply, not guaranteed." },
  { name: "Late assignment", body: { prompt: "I submitted my assignment 2 days late. What happens?" }, expectStatus: 200, expected: "10% per day penalty (tool topic: assignments)." },
  { name: "Empty prompt", body: { prompt: "  " }, expectStatus: 400, expected: "HTTP 400 validation error." },
];
