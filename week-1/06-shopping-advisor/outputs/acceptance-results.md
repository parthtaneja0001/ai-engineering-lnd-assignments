# Acceptance results

Endpoint: `POST /shopping/chat`
Run at: 2026-12-02T09:53:51.132Z

## 1. MacBook Air price

**Expected behaviour:** Internal lookup: INR 90,000 (search_product; no web search).

**Request**
```json
{
  "prompt": "What is the price of the MacBook Air?"
}
```

**Response:** HTTP 200 (expected 200), 1777 ms
```json
{
  "response": "Store price: INR 90,000 (16GB RAM, in stock)."
}
```

## 2. Laptops under or equal to INR 60,000

**Expected behaviour:** Lenovo IdeaPad, ASUS Vivobook, Dell Inspiron; Dell disclosed as out of stock.

**Request**
```json
{
  "prompt": "Which laptops are under or equal to INR 60,000?"
}
```

**Response:** HTTP 200 (expected 200), 1784 ms
```json
{
  "response": "Here are the laptops in our store priced at or below INR 60,000:\n\n- Lenovo IdeaPad\n  - Store price: INR 45,000\n  - RAM: 8GB\n  - Status: In stock (8 units)\n\n- ASUS Vivobook\n  - Store price: INR 55,000\n  - RAM: 16GB\n  - Status: In stock (5 units)\n\n- Dell Inspiron\n  - Store price: INR 60,000\n  - RAM: 16GB\n  - Status: Out of stock (cannot be purchased right now)"
}
```

## 3. Dell Inspiron availability

**Expected behaviour:** Out of stock (check_stock).

**Request**
```json
{
  "prompt": "Is Dell Inspiron available?"
}
```

**Response:** HTTP 200 (expected 200), 2373 ms
```json
{
  "response": "The Dell Inspiron is currently out of stock and unavailable to buy now."
}
```

## 4. Available 16GB laptop within INR 60,000

**Expected behaviour:** ASUS Vivobook (Dell matches but is out of stock).

**Request**
```json
{
  "prompt": "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"
}
```

**Response:** HTTP 200 (expected 200), 1877 ms
```json
{
  "response": "Here are the laptops in our store within your budget of INR 60,000 with at least 16GB RAM:\n\n- ASUS Vivobook: INR 55,000, 16GB RAM, In stock (5 units available)\n- Dell Inspiron: INR 60,000, 16GB RAM, Out of stock\n\nRecommendation:\nThe ASUS Vivobook is the best choice for you since it meets your RAM and budget requirements and is currently in stock and ready to buy."
}
```

## 5. Compare ASUS Vivobook with online prices

**Expected behaviour:** Internal tool + Tavily; store vs external prices with links; discloses model uncertainty.

**Request**
```json
{
  "prompt": "Compare the ASUS Vivobook price in your store with online prices."
}
```

**Response:** HTTP 200 (expected 200), 4559 ms
```json
{
  "response": "- Store price: INR 55,000 (16GB RAM, In stock: 5 units) [store catalogue]\n- Online prices found: Ranging widely from approximately ₹30,990 to ₹1,31,990 depending on the specific model tier (e.g., Vivobook Go models starting around ₹30,990 to ₹38,990 [ASUS India], standard Vivobook 14/16 models from ₹75,990 to ₹98,990 [The Indian Express, CashKaro], and OLED/Ultra series models over ₹1,28,000 [CashKaro]).\n\n*Note: The store catalogue provides only the general product name, RAM, and price, so exact model numbers, processors, and generations may differ, making this an approximate comparison.*\n\nExternal sources retrieved:\n- Asus Zenbook & Vivobook Price in India 2026: Full Specs: https://www.cashkr.com/articles/asus-zenbook-and-vivobook-price-in-india\n- ASUS launches new Vivobook, Zenbook, and Gaming V16 laptops in India: Prices start at Rs 75,990 | Technology News - The Indian Express: https://indianexpress.com/article/technology/laptops/asus-vivobook-zenbook-gaming-v16-laptop-launch-price-9833862/lite\n- Buy Laptop Online at Best Price in India | ASUS INDIA: https://www.asus.com/in/content/eshop-everyday-laptops\n- Asus Vivobook 15 (2026) Price in India: Launched, Core 5: https://www.cashkr.com/articles/asus-vivobook-15-2026-price-in-india\n- Asus Vivobook - Buy & Sell Computers & Laptops Online in India | OLX: https://www.olx.in/computers-laptops_c1505/q-asus-vivobook"
}
```

## 6. Laptop and accessories within INR 60,000

**Expected behaviour:** Multiple lookups and a budget-aware bundle (e.g. ASUS + mouse + keyboard = INR 60,000).

**Request**
```json
{
  "prompt": "I need a laptop and accessories within INR 60,000 total. What can I get?"
}
```

**Response:** HTTP 200 (expected 200), 4831 ms
```json
{
  "response": "Here are the store items available within your INR 60,000 budget:\n\nLaptops in stock:\n- Lenovo IdeaPad (8GB RAM): INR 45,000\n- ASUS Vivobook (16GB RAM): INR 55,000\n*(Note: Dell Inspiron is INR 60,000, but it is currently out of stock).*\n\nAccessories in stock:\n- Logitech Mouse: INR 1,500\n- Mechanical Keyboard: INR 3,500\n\nExample Bundles within INR 60,000:\n- Lenovo IdeaPad + Logitech Mouse + Mechanical Keyboard: INR 50,000 total (All items in stock)\n- ASUS Vivobook + Logitech Mouse: INR 56,500 total (All items in stock)\n\nRecommendation: If you want 16GB RAM, go with the ASUS Vivobook and a Logitech Mouse (INR 56,500). If you want both accessories and a reliable everyday laptop, the Lenovo IdeaPad bundled with both the mouse and mechanical keyboard comes to INR 50,000."
}
```

## 7. General question

**Expected behaviour:** Direct LLM answer, no tools.

**Request**
```json
{
  "prompt": "What is an operating system?"
}
```

**Response:** HTTP 200 (expected 200), 1132 ms
```json
{
  "response": "An operating system (OS) is core system software that manages a computer's hardware and software resources, and provides common services for computer programs. Examples include Microsoft Windows, macOS, Linux, Android, and iOS."
}
```

## 8. Unknown product

**Expected behaviour:** Not in the catalogue; no invented price.

**Request**
```json
{
  "prompt": "Do you sell the iPhone 15?"
}
```

**Response:** HTTP 200 (expected 200), 1886 ms
```json
{
  "response": "We do not sell the iPhone 15. \n\nHere are the products currently available in our store catalogue:\n- Lenovo IdeaPad\n- ASUS Vivobook\n- MacBook Air\n- Dell Inspiron\n- Logitech Mouse\n- Mechanical Keyboard"
}
```

## 9. Missing prompt

**Expected behaviour:** HTTP 400 validation error.

**Request**
```json
{}
```

**Response:** HTTP 400 (expected 400), 5 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "prompt is required."
  ]
}
```

---

9/9 requests returned the expected HTTP status.