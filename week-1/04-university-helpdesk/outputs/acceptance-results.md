# Acceptance results

Endpoint: `POST /helpdesk/chat`
Run at: 2026-12-02T09:51:48.961Z

## 1. Library at 9 PM

**Expected behaviour:** Yes, within 8 AM to 10 PM (tool topic: library).

**Request**
```json
{
  "prompt": "Can I enter the library at 9 PM?"
}
```

**Response:** HTTP 200 (expected 200), 1738 ms
```json
{
  "response": "Yes, you can enter the library at 9 PM since it is open until 10 PM."
}
```

## 2. Library paraphrase

**Expected behaviour:** 10 PM (tool topic: library).

**Request**
```json
{
  "prompt": "What time does the library close?"
}
```

**Response:** HTTP 200 (expected 200), 1535 ms
```json
{
  "response": "The library closes at 10 PM. Let me know if you need help with anything else!"
}
```

## 3. Fee deadline

**Expected behaviour:** December 5 (tool topic: fees).

**Request**
```json
{
  "prompt": "When must I pay fees?"
}
```

**Response:** HTTP 200 (expected 200), 1304 ms
```json
{
  "response": "The semester fee payment deadline is December 5. Please make sure to pay your fees by this date!"
}
```

## 4. 70% attendance

**Expected behaviour:** No, below the required 75%; no invented consequences.

**Request**
```json
{
  "prompt": "Is 70% attendance enough?"
}
```

**Response:** HTTP 200 (expected 200), 2108 ms
```json
{
  "response": "Since the university requires a minimum attendance of 75%, 70% attendance is not enough."
}
```

## 5. Exams and fees together

**Expected behaviour:** Two tool calls: exams begin December 15, fees due December 5.

**Request**
```json
{
  "prompt": "When are exams and fees due?"
}
```

**Response:** HTTP 200 (expected 200), 1149 ms
```json
{
  "response": "End-term examinations begin on December 15, and the semester fee payment deadline is December 5. Let me know if you need help with anything else!"
}
```

## 6. Missing information

**Expected behaviour:** Information unavailable; nothing invented.

**Request**
```json
{
  "prompt": "What is the hostel Wi-Fi password?"
}
```

**Response:** HTTP 200 (expected 200), 711 ms
```json
{
  "response": "This information is not available from the helpdesk. Please contact the university administration for assistance with hostel Wi-Fi passwords."
}
```

## 7. Scholarship with 9.2 CGPA

**Expected behaviour:** Eligible to apply, not guaranteed.

**Request**
```json
{
  "prompt": "Am I guaranteed a scholarship with 9.2 CGPA?"
}
```

**Response:** HTTP 200 (expected 200), 1252 ms
```json
{
  "response": "A CGPA above 9 makes you eligible to apply for a merit scholarship, but eligibility does not guarantee approval. Wishing you the best of luck with your application!"
}
```

## 8. Late assignment

**Expected behaviour:** 10% per day penalty (tool topic: assignments).

**Request**
```json
{
  "prompt": "I submitted my assignment 2 days late. What happens?"
}
```

**Response:** HTTP 200 (expected 200), 1434 ms
```json
{
  "response": "Since you submitted your assignment 2 days late, a penalty of 10% per day will apply to your grade."
}
```

## 9. Empty prompt

**Expected behaviour:** HTTP 400 validation error.

**Request**
```json
{
  "prompt": "  "
}
```

**Response:** HTTP 400 (expected 400), 3 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "prompt must not be empty."
  ]
}
```

---

9/9 requests returned the expected HTTP status.