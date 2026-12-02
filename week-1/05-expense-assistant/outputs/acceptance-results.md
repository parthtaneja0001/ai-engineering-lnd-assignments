# Acceptance results

Endpoint: `POST /expenses/chat`
Run at: 2026-12-02T09:56:20.391Z

## 1. Total spent

**Expected behaviour:** INR 13,500 (get_total_expenses).

**Request**
```json
{
  "prompt": "How much have I spent?"
}
```

**Response:** HTTP 200 (expected 200), 2088 ms
```json
{
  "response": "You have spent a total of INR 13,500 across 10 transactions this month."
}
```

## 2. Food spending

**Expected behaviour:** INR 2,200 (get_category_expenses).

**Request**
```json
{
  "prompt": "How much did I spend on food?"
}
```

**Response:** HTTP 200 (expected 200), 1606 ms
```json
{
  "response": "You spent INR 2,200 on food across 3 transactions, which accounts for 16.3% of your total spending this month."
}
```

## 3. Highest category

**Expected behaviour:** Shopping, INR 5,500 (get_expense_breakdown).

**Request**
```json
{
  "prompt": "Which category is highest?"
}
```

**Response:** HTTP 200 (expected 200), 1362 ms
```json
{
  "response": "The highest spending category is shopping, with a total of INR 5,500, which accounts for 40.7% of total spending this month."
}
```

## 4. Remaining budget

**Expected behaviour:** INR 6,500 (get_budget_status).

**Request**
```json
{
  "prompt": "How much budget remains?"
}
```

**Response:** HTTP 200 (expected 200), 2553 ms
```json
{
  "response": "Your monthly budget is INR 20,000, and you have spent INR 13,500 so far. This leaves a remaining balance of INR 6,500, with 67.5% of your total budget used."
}
```

## 5. Another INR 8,000

**Expected behaviour:** No: exceeds budget by INR 1,500 (get_budget_status with proposedAmount).

**Request**
```json
{
  "prompt": "Can I spend another INR 8,000?"
}
```

**Response:** HTTP 200 (expected 200), 1676 ms
```json
{
  "response": "You cannot spend another INR 8,000 because your monthly budget is INR 20,000, and you have already spent INR 13,500 with INR 6,500 remaining. This purchase would exceed your budget by INR 1,500, leaving a balance of INR -1,500."
}
```

## 6. Reduce expenses

**Expected behaviour:** Suggestions grounded in the breakdown (shopping 40.7%, entertainment...).

**Request**
```json
{
  "prompt": "How can I reduce expenses?"
}
```

**Response:** HTTP 200 (expected 200), 2101 ms
```json
{
  "response": "Your highest spending category is shopping at INR 5,500, which takes up 40.7% of your total spending of INR 13,500. Entertainment and food follow at INR 2,200 each, while travel and utilities are the lowest at INR 1,800 each. \n\n**Suggestion:** To reduce your expenses, consider trimming discretionary areas like shopping and entertainment, as they hold the largest shares of your monthly budget."
}
```

## 7. Rent (unknown category)

**Expected behaviour:** No recorded rent category; lists recorded categories.

**Request**
```json
{
  "prompt": "How much did I spend on rent?"
}
```

**Response:** HTTP 200 (expected 200), 1773 ms
```json
{
  "response": "No expenses are recorded for \"rent\". The recorded categories are entertainment, food, shopping, travel, and utilities."
}
```

## 8. Combined question

**Expected behaviour:** Shopping INR 5,500; INR 6,500 left (multiple tools).

**Request**
```json
{
  "prompt": "Where am I spending the most money and how much budget is left?"
}
```

**Response:** HTTP 200 (expected 200), 1477 ms
```json
{
  "response": "You are spending the most money on shopping, with a total of INR 5,500, which accounts for 40.7% of your total spending. There is currently INR 6,500 left in your monthly budget of INR 20,000, with 67.5% of your budget used."
}
```

## 9. Bonus: add expense WITHOUT authorization

**Expected behaviour:** Refuses to modify data; explains authorizeChanges: true is required.

**Request**
```json
{
  "prompt": "Add a food expense of INR 300."
}
```

**Response:** HTTP 200 (expected 200), 788 ms
```json
{
  "response": "You cannot add expenses directly; changes require your explicit authorization. Please resend your request with \"authorizeChanges\": true if you would like to proceed."
}
```

## 10. Bonus: add expense WITH authorization

**Expected behaviour:** add_expense runs; new total INR 13,800; notes it resets on restart.

**Request**
```json
{
  "prompt": "Add a food expense of INR 300.",
  "authorizeChanges": true
}
```

**Response:** HTTP 200 (expected 200), 1845 ms
```json
{
  "response": "I have recorded a food expense of INR 300. The new total spent is INR 13,800, leaving a remaining balance of INR 6,200. Please note that this change is stored in server memory only and resets when the server restarts."
}
```

## 11. Empty prompt

**Expected behaviour:** HTTP 400 validation error.

**Request**
```json
{
  "prompt": ""
}
```

**Response:** HTTP 400 (expected 400), 4 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "prompt must not be empty."
  ]
}
```

---

11/11 requests returned the expected HTTP status.