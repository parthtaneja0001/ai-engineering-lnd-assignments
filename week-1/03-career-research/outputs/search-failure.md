# Search failure scenario

Server started with an invalid TAVILY_API_KEY to simulate a search outage.

**Request** `POST /career/analyze`
```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "JavaScript",
    "Node.js"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200
```json
{
  "response": "Search disclosure: the live job-market search failed or returned no usable results, so this response contains no verified current market data. Treat everything below as general guidance, not as evidence of current job requirements.\n\n## 1. Current market requirements (from search)\nSearch failed / insufficient evidence due to a technical error with the search tool. No current market data could be retrieved. The following guidance is based on general software industry standards for fresher backend developers in India.\n\n## 2. Your existing strengths\n- Core language and runtime: JavaScript, Node.js (matches common web backend stacks).\n- Experience level: Fresher, meaning foundational concepts, problem-solving, and a willingness to learn are primary evaluation criteria.\n\n## 3. Skill gaps and priorities\n- Express.js / NestJS (High priority): Needed to build structured APIs in Node.js, as raw Node.js is rarely used directly for production apps.\n- Databases - MongoDB / SQL (High priority): Backend roles universally require data persistence and query management.\n- Git and Version Control (Medium priority): Essential for collaborative software engineering and code management.\n- API Design & Testing - REST, Postman (Medium priority): Crucial for building and verifying backend endpoints.\n\n## 4. 4-week learning roadmap\n- **Week 1:** \n  - *Focus:* Web Frameworks & Routing\n  - *Specific topics:* Express.js fundamentals, routing, middleware, and request/response handling.\n  - *Concrete weekly outcome:* Build a basic REST API with CRUD routes for a mock resource.\n- **Week 2:** \n  - *Focus:* Databases & Data Modeling\n  - *Specific topics:* Connecting Node.js to MongoDB using Mongoose (or PostgreSQL using Prisma), schema design, and data validation.\n  - *Concrete weekly outcome:* Integrate a database into your Week 1 API to persist data permanently.\n- **Week 3:** \n  - *Focus:* Authentication & Security\n  - *Specific topics:* JSON Web Tokens (JWT), password hashing (bcrypt), environment variables, and basic input validation.\n  - *Concrete weekly outcome:* Secure your API with user registration, login authentication, and protected routes.\n- **Week 4:** \n  - *Focus:* Version Control, Testing & Deployment\n  - *Specific topics:* Git basics, testing endpoints with Postman, and deploying the backend to a free hosting platform (like Render or Vercel).\n  - *Concrete weekly outcome:* A fully deployed, documented, and tested backend repository on GitHub.\n\n## 5. Project recommendations\n- **Project 1: Task Management REST API**\n  - *Skills demonstrated:* Node.js, Express.js, MongoDB/Mongoose, JWT Authentication, Postman testing.\n  - *Description:* A backend service where users can register, log in, and manage personal tasks with full CRUD functionality and protected routes.\n- **Project 2: E-Commerce Product & Inventory Service**\n  - *Skills demonstrated:* Relational or NoSQL database relationships, error handling, pagination, sorting, and environment configuration.\n  - *Description:* A backend service handling product catalogs, inventory counts, and category filtering for an online store.\n\n## 6. Sources\n- (No sources used due to search API failure; guidance derived from standard industry practices)."
}
```
