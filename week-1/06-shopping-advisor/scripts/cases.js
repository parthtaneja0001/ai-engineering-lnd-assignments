export const ENDPOINT = "/shopping/chat";
export const DEFAULT_PORT = 3006;

export const CASES = [
  { name: "MacBook Air price", body: { prompt: "What is the price of the MacBook Air?" }, expectStatus: 200, expected: "Internal lookup: INR 90,000 (search_product; no web search)." },
  { name: "Laptops under or equal to INR 60,000", body: { prompt: "Which laptops are under or equal to INR 60,000?" }, expectStatus: 200, expected: "Lenovo IdeaPad, ASUS Vivobook, Dell Inspiron; Dell disclosed as out of stock." },
  { name: "Dell Inspiron availability", body: { prompt: "Is Dell Inspiron available?" }, expectStatus: 200, expected: "Out of stock (check_stock)." },
  { name: "Available 16GB laptop within INR 60,000", body: { prompt: "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?" }, expectStatus: 200, expected: "ASUS Vivobook (Dell matches but is out of stock)." },
  { name: "Compare ASUS Vivobook with online prices", body: { prompt: "Compare the ASUS Vivobook price in your store with online prices." }, expectStatus: 200, expected: "Internal tool + Tavily; store vs external prices with links; discloses model uncertainty." },
  { name: "Laptop and accessories within INR 60,000", body: { prompt: "I need a laptop and accessories within INR 60,000 total. What can I get?" }, expectStatus: 200, expected: "Multiple lookups and a budget-aware bundle (e.g. ASUS + mouse + keyboard = INR 60,000)." },
  { name: "General question", body: { prompt: "What is an operating system?" }, expectStatus: 200, expected: "Direct LLM answer, no tools." },
  { name: "Unknown product", body: { prompt: "Do you sell the iPhone 15?" }, expectStatus: 200, expected: "Not in the catalogue; no invented price." },
  { name: "Missing prompt", body: {}, expectStatus: 400, expected: "HTTP 400 validation error." },
];
