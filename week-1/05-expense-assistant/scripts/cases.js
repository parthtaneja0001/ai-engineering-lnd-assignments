export const ENDPOINT = "/expenses/chat";
export const DEFAULT_PORT = 3005;

export const CASES = [
  { name: "Total spent", body: { prompt: "How much have I spent?" }, expectStatus: 200, expected: "INR 13,500 (get_total_expenses)." },
  { name: "Food spending", body: { prompt: "How much did I spend on food?" }, expectStatus: 200, expected: "INR 2,200 (get_category_expenses)." },
  { name: "Highest category", body: { prompt: "Which category is highest?" }, expectStatus: 200, expected: "Shopping, INR 5,500 (get_expense_breakdown)." },
  { name: "Remaining budget", body: { prompt: "How much budget remains?" }, expectStatus: 200, expected: "INR 6,500 (get_budget_status)." },
  { name: "Another INR 8,000", body: { prompt: "Can I spend another INR 8,000?" }, expectStatus: 200, expected: "No: exceeds budget by INR 1,500 (get_budget_status with proposedAmount)." },
  { name: "Reduce expenses", body: { prompt: "How can I reduce expenses?" }, expectStatus: 200, expected: "Suggestions grounded in the breakdown (shopping 40.7%, entertainment...)." },
  { name: "Rent (unknown category)", body: { prompt: "How much did I spend on rent?" }, expectStatus: 200, expected: "No recorded rent category; lists recorded categories." },
  { name: "Combined question", body: { prompt: "Where am I spending the most money and how much budget is left?" }, expectStatus: 200, expected: "Shopping INR 5,500; INR 6,500 left (multiple tools)." },
  { name: "Bonus: add expense WITHOUT authorization", body: { prompt: "Add a food expense of INR 300." }, expectStatus: 200, expected: "Refuses to modify data; explains authorizeChanges: true is required." },
  { name: "Bonus: add expense WITH authorization", body: { prompt: "Add a food expense of INR 300.", authorizeChanges: true }, expectStatus: 200, expected: "add_expense runs; new total INR 13,800; notes it resets on restart." },
  { name: "Empty prompt", body: { prompt: "" }, expectStatus: 400, expected: "HTTP 400 validation error." },
];
