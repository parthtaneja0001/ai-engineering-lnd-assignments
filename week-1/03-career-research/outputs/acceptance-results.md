# Acceptance results

Endpoint: `POST /career/analyze`
Run at: 2026-12-02T09:50:37.344Z

## 1. Frontend role, React skills

**Expected behaviour:** Frontend-specific requirements and roadmap with retrieved source URLs.

**Request**
```json
{
  "targetRole": "Frontend Developer",
  "currentSkills": [
    "HTML",
    "CSS",
    "JavaScript",
    "React"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200 (expected 200), 6897 ms
```json
{
  "response": "## 1. Current market requirements (from search)\n* Core web fundamentals including HTML, CSS, and JavaScript are cited as mandatory foundational requirements for entry-level roles (https://www.eventbeep.com/en/career-guides/frontend-developer-salary-in-india).\n* React.js and Next.js are highlighted as the dominant frontend framework skills in Indian hiring (https://www.eventbeep.com/en/career-guides/frontend-developer-salary-in-india).\n* TypeScript familiarity and adoption provide a notable hiring and salary advantage for freshers (https://resources.instahyre.com/blog/frontend-developer-salary-in-india).\n* Responsive and mobile-first web design, along with basic knowledge of REST APIs and frontend-backend integration, are recurring technical expectations (https://www.placement-officer.com/2026/09/data-eminence-hiring-frontend-developer.html).\n* Version control proficiency using Git and GitHub is explicitly required across postings (https://www.placement-officer.com/2026/09/data-eminence-hiring-frontend-developer.html).\n* Modern utility styling frameworks such as Tailwind CSS and component ecosystems like shadcn/ui appear frequently in job specifications (https://www.placement-officer.com/2026/09/data-eminence-hiring-frontend-developer.html).\n* A strong portfolio featuring live, deployed applications on GitHub is critical for freshers to secure interviews (https://requirehire.com/blog/web-developer-jobs-for-freshers-in-india-2026-complete-guide-employer-insight).\n\n## 2. Your existing strengths\nYour current core skills—HTML, CSS, JavaScript, and React—directly address the foundational expectations found in the market research. As a fresher with these skills, you already possess the core building blocks required for entry-level React developer roles in India.\n\n## 3. Skill gaps and priorities\n* **TypeScript:** High priority. The research indicates that TypeScript familiarity distinguishes candidates and provides a competitive edge over plain JavaScript.\n* **Tailwind CSS & Component Libraries (shadcn/ui):** High priority. Modern job listings frequently emphasize utility-first styling and component-driven development.\n* **REST API Integration & Git:** Medium priority. Essential for connecting UIs to backends and managing source code collaboratively, though often tested via practical project implementation.\n* **Next.js & Deployment:** Medium priority. Highly sought-after framework extensions that elevate static React apps to production-grade applications.\n\n## 4. 4-week learning roadmap\n* **Week 1: TypeScript Fundamentals & Modern CSS (Tailwind)**\n  * Focus: Transitioning from vanilla JavaScript to TypeScript and adopting utility-first styling.\n  * Topics: TypeScript types, interfaces, generics, Tailwind CSS configuration, and responsive layouts.\n  * Outcome: Refactor a small existing React component to TypeScript and style it using Tailwind CSS.\n* **Week 2: Advanced React, API Integration & Routing**\n  * Focus: Connecting React apps to external data sources and managing component states effectively.\n  * Topics: Custom hooks, `fetch`/`axios` with REST APIs, error handling, loading states, and Git workflow.\n  * Outcome: Build a functional dashboard application that fetches and displays live data from a public API.\n* **Week 3: Introduction to Next.js & UI Component Ecosystems**\n  * Focus: Understanding server-side rendering concepts and modern UI primitives (shadcn/ui).\n  * Topics: Next.js app router, server vs. client components, dynamic routing, and integrating accessible UI components.\n  * Outcome: Convert the Week 2 dashboard into a multi-page Next.js application.\n* **Week 4: Portfolio Polish, Testing Basics & Deployment**\n  * Focus: Finalizing projects for public showcase and deploying live production builds.\n  * Topics: Vercel deployment, README documentation, basic frontend testing concepts, and code clean-up.\n  * Outcome: Two fully deployed, production-ready projects published on GitHub with professional documentation.\n\n## 5. Project recommendations\n* **Project 1: API-Driven Data Dashboard (React, Tailwind CSS, TypeScript, Public REST API)** \n  * Demonstrates: TypeScript proficiency, responsive design, API integration, and clean state management.\n* **Project 2: Full-Featured Web Application with Next.js & shadcn/ui**\n  * Demonstrates: Next.js routing, modern component library usage, and end-to-end deployment.\n\n## 6. Sources\n* https://www.eventbeep.com/en/career-guides/frontend-developer-salary-in-india\n* https://www.placement-officer.com/2026/09/data-eminence-hiring-frontend-developer.html\n* https://myinternships.in/fresher-jobs/frontend-developer-fresher-jobs\n* https://resources.instahyre.com/blog/frontend-developer-salary-in-india\n* https://requirehire.com/blog/web-developer-jobs-for-freshers-in-india-2026-complete-guide-employer-insight"
}
```

## 2. Backend role, Node.js skills

**Expected behaviour:** Backend-specific roadmap; strengths include Node.js/Express.

**Request**
```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "JavaScript",
    "Node.js",
    "Express",
    "MongoDB"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200 (expected 200), 6943 ms
```json
{
  "response": "## 1. Current market requirements (from search)\n- Node.js and Express.js framework experience supporting startup and product-company backend roles ([Glassdoor](https://www.glassdoor.co.in/Job/india-backend-developer-fresher-jobs-SRCH_IL.0,5_IN115_KO6,31.htm), [Velonx Insights](https://velonx.in/blog/backend-developer-roadmap-for-freshers-in-india-2026-guide)).\n- Working knowledge of databases, including MongoDB and relational databases like SQL / MySQL / PostgreSQL ([Glassdoor](https://www.glassdoor.co.in/Job/india-backend-developer-fresher-jobs-SRCH_IL.0,5_IN115_KO6,31.htm), [Jobion](https://jobion.in/career-guide/backend-developer-fresher), [Scaler](https://www.scaler.com/topics/backend-course)).\n- Proficiency in designing and building REST APIs, along with tool familiarity such as Postman, npm, and Git/GitHub ([Glassdoor](https://www.glassdoor.co.in/Job/india-backend-developer-fresher-jobs-SRCH_IL.0,5_IN115_KO6,31.htm), [Scaler](https://www.scaler.com/topics/backend-course)).\n- Basic deployment or cloud familiarity (such as deploying a project on free-tier cloud platforms or Render/AWS) and understanding of basic system design or code structure ([Velonx Insights](https://velonx.in/blog/backend-developer-roadmap-for-freshers-in-india-2026-guide), [Scaler](https://www.scaler.com/topics/backend-course)).\n\n## 2. Your existing strengths\n- **JavaScript & Node.js / Express:** You already possess foundational knowledge in the core language and runtime stack highlighted in startup and product-focused fresher postings.\n- **MongoDB:** You are familiar with NoSQL document databases, which complements the data-layer requirements found in Node-based tech stacks.\n\n## 3. Skill gaps and priorities\n- **SQL / Relational Databases (PostgreSQL / MySQL):** High priority. While you know MongoDB, retrieved job descriptions consistently list relational database concepts and SQL queries as a core evaluation area.\n- **Git, GitHub, and Postman:** Medium priority. Standard workflow tools required for collaboration and API testing that appear explicitly across fresher support listings.\n- **Basic Deployment / Cloud Basics:** Low priority for initial applications, but helpful for setting apart portfolio projects via live deployments (e.g., Render or AWS free tier).\n\n## 4. 4-week learning roadmap\n- **Week 1: Relational Database Foundations (SQL)**\n  - *Focus:* SQL queries, relational database design, and normalization.\n  - *Specific Topics:* Joins, aggregations, subqueries, indexing, and integrating PostgreSQL with Node.js using an ORM/query builder (like Prisma or pg).\n  - *Outcome:* A fully functioning Node.js script or micro-service that successfully performs CRUD operations and complex joins against a PostgreSQL database.\n- **Week 2: Advanced REST API Design & Testing**\n  - *Focus:* Clean architecture, error handling, validation, and API testing.\n  - *Specific Topics:* Input validation (using Joi or Zod), centralized error handling middleware, JWT authentication, and comprehensive API collection testing in Postman.\n  - *Outcome:* A secure, authenticated REST API backend featuring robust validation and documented endpoints.\n- **Week 3: Version Control & Collaboration Workflow**\n  - *Focus:* Professional Git workflows and project structuring.\n  - *Specific Topics:* Branching strategies, pull requests, handling merge conflicts, environment variable management (`dotenv`), and writing clean README documentation.\n  - *Outcome:* Code repositories structured cleanly on GitHub with clear commit histories and environment configuration setups.\n- **Week 4: Deployment & Portfolio Polish**\n  - *Focus:* Bringing projects live and preparing for interviews.\n  - *Specific Topics:* Deploying a backend application to a cloud host (such as Render or Vercel), configuring database connection pooling for production, and reviewing common backend interview questions.\n  - *Outcome:* At least one fully deployed, production-ready backend application with a live URL and clean GitHub repository.\n\n## 5. Project recommendations\n- **Project 1: E-commerce Order Management & Inventory API**\n  - *Skills demonstrated:* Node.js, Express, PostgreSQL/SQL, and complex database transactions.\n  - *Description:* Build a backend service that manages products, customer profiles, and orders, enforcing database constraints and transactions so inventory decreases safely when an order is placed.\n- **Project 2: Secure Task & Project Management REST API**\n  - *Skills demonstrated:* JavaScript, Express, MongoDB, JWT Authentication, Zod/Joi validation, and Postman API testing.\n  - *Description:* Create a multi-user application where users can register, log in securely with JWT tokens, and perform CRUD operations on private tasks with role-based validation.\n\n## 6. Sources\n- [Glassdoor India Backend Developer Fresher Jobs](https://www.glassdoor.co.in/Job/india-backend-developer-fresher-jobs-SRCH_IL.0,5_IN115_KO6,31.htm)\n- [Jobion Backend Developer Fresher Career Guide India 2026](https://jobion.in/career-guide/backend-developer-fresher)\n- [Velonx Insights Backend Developer Roadmap for Freshers in India (2026 Guide)](https://velonx.in/blog/backend-developer-roadmap-for-freshers-in-india-2026-guide)\n- [Scaler Backend Course Guide](https://www.scaler.com/topics/backend-course)\n- [CodeBegun Backend Developer Roadmap 2026](https://www.codebegun.com/career/backend-developer-roadmap-2026)"
}
```

## 3. AI Engineer, no AI skills

**Expected behaviour:** Beginner-friendly plan starting from fundamentals.

**Request**
```json
{
  "targetRole": "AI Engineer",
  "currentSkills": [],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 200 (expected 200), 5349 ms
```json
{
  "response": "## 1. Current market requirements (from search)\n- **Python and Core Machine Learning:** Proficiency in Python, fundamental machine learning concepts, data preprocessing, and familiarity with frameworks like TensorFlow or PyTorch are baseline requirements for entry-level AI roles. (https://wininlifeacademy.com/ai-jobs-for-freshers-in-india)\n- **Generative AI & LLM Applications:** Demand exists for building chatbots, Retrieval-Augmented Generation (RAG) pipelines, integrating vector databases, and using model APIs or frameworks like LangChain. (https://papersadda.com/article/ai-genai-jobs-for-freshers-india-2026, https://www.aiacademia.in/blog/ai-jobs-for-freshers-india-2026)\n- **Data Handling & SQL:** Strong foundation in SQL and data handling is consistently listed alongside programming skills for junior engineering and data-focused roles. (https://wininlifeacademy.com/ai-jobs-for-freshers-in-india)\n- **Practical Portfolio & GitHub:** A strong GitHub portfolio showcasing applied projects, deployed applications, and practical implementation outweighs pure degree credentials for fresher hiring. (https://technicaladda.in/ai-jobs-for-freshers-india)\n- **Deployment and MLOps Basics:** Familiarity with basic deployment, cloud platforms, and containerization (such as Docker) are highlighted as key differentiators for entry-level candidates. (https://aijobindia.com/ai-engineer-salary-in-india, https://wininlifeacademy.com/ai-jobs-for-freshers-in-india)\n\n## 2. Your existing strengths\nYou are starting as a complete beginner with no prior skills listed, which is completely fine for a 4-week intensive orientation phase to build a structured foundation.\n\n## 3. Skill gaps and priorities\n- **Python Programming & SQL:** High Priority. Essential baseline required for all AI and data manipulation tasks found in market postings.\n- **Machine Learning Foundations & Libraries (Scikit-Learn/PyTorch):** High Priority. Required to understand how models function rather than just wrapping APIs.\n- **Generative AI & RAG Concepts:** Medium Priority. Needed for modern application development and chatbot creation roles.\n- **Deployment & Portfolio (GitHub):** Medium Priority. Critical for proving technical capability to employers through tangible projects.\n\n## 4. 4-week learning roadmap\n- **Week 1: Python & Data Fundamentals**\n  - *Focus:* Python syntax, data structures (lists, dictionaries), basic functions, and SQL queries.\n  - *Outcome:* Write clean Python scripts and basic SQL queries to manipulate datasets.\n- **Week 2: Core Machine Learning Basics**\n  - *Focus:* Supervised vs. unsupervised learning, data preprocessing, and Scikit-Learn for basic regression and classification.\n  - *Outcome:* Build, train, and evaluate a basic ML model on a public dataset.\n- **Week 3: Generative AI & API Integration**\n  - *Focus:* Prompt engineering principles, working with LLM APIs, and introduction to RAG (Retrieval-Augmented Generation).\n  - *Outcome:* Build a simple Python script that queries an LLM using custom text context.\n- **Week 4: Portfolio Project & Deployment**\n  - *Focus:* Packaging your application, basic containerization/deployment concepts, and structuring a clean GitHub repository.\n  - *Outcome:* Publish a completed project repository with a clear README to GitHub.\n\n## 5. Project recommendations\n- **Project 1: Customer Support Q&A Chatbot (GenAI):** Build a basic Python application utilizing an LLM API to answer questions based on a provided local document text file. *Demonstrates:* Python, API integration, prompt engineering, and GenAI application logic.\n- **Project 2: Predictive Housing Price or Customer Churn Model (ML):** End-to-end exploratory data analysis and Scikit-Learn model training on a public dataset. *Demonstrates:* Python data structures, data preprocessing, model evaluation, and GitHub version control.\n\n## 6. Sources\n- https://aijobindia.com/ai-engineer-salary-in-india\n- https://papersadda.com/article/ai-genai-jobs-for-freshers-india-2026\n- https://wininlifeacademy.com/ai-jobs-for-freshers-in-india\n- https://technicaladda.in/ai-jobs-for-freshers-india\n- https://www.aiacademia.in/blog/ai-jobs-for-freshers-india-2026"
}
```

## 4. Different target location

**Expected behaviour:** Research and sources relevant to Berlin/Germany.

**Request**
```json
{
  "targetRole": "Backend Developer",
  "currentSkills": [
    "Java",
    "Spring Boot"
  ],
  "experienceLevel": "Junior (1 year)",
  "location": "Berlin, Germany"
}
```

**Response:** HTTP 200 (expected 200), 6008 ms
```json
{
  "response": "## 1. Current market requirements (from search)\n* Core backend technology stack for Java positions includes Java EE / Java, Spring Boot, REST APIs, and database technologies such as PostgreSQL and Redis (https://www.stepstone.de/jobs/java-backend-developer/in-berlin, https://jobrise.io/en/blog/backend-developer-jobs-berlin-2026-application-guide).\n* Containerization and infrastructure basics like Docker, Linux, and Cloud platforms (AWS) are frequently mentioned across postings (https://www.stepstone.de/jobs/java-backend-developer/in-berlin, https://jobrise.io/en/blog/backend-developer-jobs-berlin-2026-application-guide, https://de.indeed.com/q-junior-backend-developer-l-berlin-jobs.html).\n* Testing methodologies and tools such as JUnit and automated testing for scalable APIs are emphasized in developer requirements (https://jobrise.io/en/blog/backend-developer-jobs-berlin-2026-application-guide, https://de.indeed.com/q-junior-backend-developer-l-berlin-jobs.html).\n* Security and authentication standards such as OpenID Connect appear in enterprise and corporate Java job listings in Berlin (https://www.stepstone.de/jobs/java-backend-developer/in-berlin).\n\n## 2. Your existing strengths\nYour core programming stack—Java and Spring Boot—directly aligns with the prominent Java Backend Developer job descriptions found across Berlin employers. With 1 year of experience, you match the prerequisite tech stack for junior openings.\n\n## 3. Skill gaps and priorities\n* **Database Integration (PostgreSQL / Redis):** High priority, as relational databases are a core requirement for persisting backend data in retrieved postings.\n* **Containerization & Deployment (Docker & AWS basics):** High priority, given the widespread market demand for cloud and container tooling.\n* **Automated Testing (JUnit & Testcontainers):** Medium priority, to satisfy expectations around code quality and robust API development.\n* **Security & Auth (Spring Security / OpenID Connect):** Low priority for a foundational scope, but useful for differentiating enterprise applications.\n\n## 4. 4-week learning roadmap\n* **Week 1: Relational Databases & Spring Data JPA**\n  * Focus: Connecting Spring Boot to PostgreSQL, writing custom queries, managing migrations with Flyway.\n  * Concrete Weekly Outcome: A running Spring Boot application connected to a local PostgreSQL database with fully configured entities and repositories.\n* **Week 2: Containerization with Docker & Basic Linux**\n  * Focus: Writing `Dockerfile` and `docker-compose.yml` to orchestrate Spring Boot and PostgreSQL together.\n  * Concrete Weekly Outcome: A multi-container local setup where both the database and the backend app spin up with a single `docker compose up` command.\n* **Week 3: Testing & CI/CD Pipelines**\n  * Focus: Writing unit and integration tests using JUnit 5 and Mockito, setting up a basic GitHub Actions workflow for automated builds.\n  * Concrete Weekly Outcome: A test suite covering core service layers with an automated build pipeline verifying code integrity on every push.\n* **Week 4: Portfolio Polish & Cloud Deployment Readiness**\n  * Focus: Adding README documentation, structuring REST endpoints cleanly, and preparing a lightweight deployment config (e.g., AWS free-tier readiness or Render/Fly.io target).\n  * Concrete Weekly Outcome: A complete, polished GitHub repository containing a production-grade microservice template.\n\n## 5. Project recommendations\n* **Project 1: Scalable Inventory / E-Commerce REST API**\n  * *Skills demonstrated:* Java, Spring Boot, PostgreSQL, Spring Data JPA, Docker Compose.\n  * *Description:* Build a backend service for product management with pagination, filtering, database constraints, and full containerized local setup.\n* **Project 2: Task Management & Authentication Service**\n  * *Skills demonstrated:* Spring Security, JWT/OAuth2 flows, JUnit testing, GitHub Actions CI.\n  * *Description:* Create a secure multi-user task tracker API featuring robust integration tests and an automated CI pipeline that runs tests on every commit.\n\n## 6. Sources\n* https://www.stepstone.de/jobs/java-backend-developer/in-berlin\n* https://jobrise.io/en/blog/backend-developer-jobs-berlin-2026-application-guide\n* https://de.indeed.com/q-junior-backend-developer-l-berlin-jobs.html"
}
```

## 5. Bonus: weeksAvailable = 8

**Expected behaviour:** Roadmap adapted to 8 weeks.

**Request**
```json
{
  "targetRole": "Data Analyst",
  "currentSkills": [
    "Excel",
    "SQL"
  ],
  "experienceLevel": "Fresher",
  "location": "Bengaluru, India",
  "weeksAvailable": 8
}
```

**Response:** HTTP 200 (expected 200), 6446 ms
```json
{
  "response": "## 1. Current market requirements (from search)\n- **MS Excel**: Strong proficiency in MS Excel (including Pivot Tables and formulas) is a core requirement, noted in 81% of job descriptions analyzed in recent market findings (https://acciojob.com/blogs/latest/top-17-data-analytics-jobs-for-freshers-in-bangalore-in-2026).\n- **SQL**: Working knowledge and strong SQL skills for data extraction, aggregation, and analysis appear in roughly 60% of entry-level job descriptions (https://acciojob.com/blogs/latest/top-17-data-analytics-jobs-for-freshers-in-bangalore-in-2026).\n- **Data Visualization (Power BI / Tableau)**: Familiarity with BI and reporting tools like Power BI or Tableau is heavily requested for dashboard creation and reporting tasks (https://myjobcampus.com/jobs/ada-data-analyst-jobs-2026-freshers-bangalore, https://acciojob.com/blogs/latest/top-17-data-analytics-jobs-for-freshers-in-bangalore-in-2026).\n- **Python or R**: Basic programming proficiency in Python or R for data handling, scripting, and data cleaning is frequently cited as a key requirement or preferred skill (https://myjobcampus.com/jobs/ada-data-analyst-jobs-2026-freshers-bangalore, https://hexerhire.in/blog/data-analyst-fresher-jobs-2026).\n- **Analytical & Communication Skills**: Strong analytical thinking, problem-solving, attention to detail, and the ability to translate business requirements to stakeholders are essential professional traits for freshers in Bengaluru (https://myjobcampus.com/jobs/ada-data-analyst-jobs-2026-freshers-bangalore, https://internshala.com/fresher-jobs/fresher-jobs/data-analyst-jobs-in-bangalore/fresher-jobs/fresher-jobs/data-analyst-jobs-in-bangalore/page-1).\n\n## 2. Your existing strengths\n- **MS Excel**: You possess foundational-to-strong capabilities in Excel, matching the tool found in 81% of reviewed job descriptions.\n- **SQL**: You have experience with SQL, which aligns directly with the core data extraction and querying requirement found in about 60% of fresher listings.\n\n## 3. Skill gaps and priorities\n- **Data Visualization (Power BI / Tableau)**: High priority. Essential because current postings frequently require dashboard creation and visual reporting skills (https://acciojob.com/blogs/latest/top-17-data-analytics-jobs-for-freshers-in-bangalore-in-2026).\n- **Python (Basic Data Analysis & Cleaning)**: High priority. Needed to bridge the gap in scripting and data preparation mentioned across multiple Bengaluru fresher postings (https://myjobcampus.com/jobs/ada-data-analyst-jobs-2026-freshers-bangalore).\n- **Basic Statistics & Business Metrics**: Medium priority. Important for interpreting analytical findings and answering business queries effectively.\n\n## 4. 8-week learning roadmap\n- **Week 1: Advanced Excel & Data Cleaning**\n  - *Focus*: Master advanced Excel functions, VLOOKUP/XLOOKUP, Pivot Tables, conditional formatting, and basic data cleaning techniques.\n  - *Outcome*: A cleaned dataset prepared and summarized using advanced Excel formulas and Pivot Tables.\n- **Week 2: Intermediate & Advanced SQL**\n  - *Focus*: Complex JOINs, subqueries, Common Table Expressions (CTEs), window functions, and data aggregation.\n  - *Outcome*: A script portfolio solving complex business problem queries on a relational database.\n- **Week 3: Introduction to Python for Data Analysis**\n  - *Focus*: Python basics, data structures, and introduction to libraries like Pandas and NumPy for handling tabular data.\n  - *Outcome*: A Jupyter Notebook demonstrating data loading, inspection, and manipulation using Pandas.\n- **Week 4: Exploratory Data Analysis (EDA) with Python**\n  - *Focus*: Handling missing values, filtering data, summary statistics, and initial data visualizations using Matplotlib/Seaborn.\n  - *Outcome* : An EDA report summarizing trends and patterns from a raw dataset using Python.\n- **Week 5: Data Visualization & Dashboarding (Power BI / Tableau)**\n  - *Focus*: Connecting data sources, data modeling, transforming data, and building interactive charts/filters in Power BI or Tableau.\n  - *Outcome*: A foundational multi-page interactive dashboard built from a sample dataset.\n- **Week 6: End-to-End Business Case Study**\n  - *Focus*: Translating a business question into an analytical workflow (SQL extraction -> Python/Excel cleaning -> Power BI dashboard).\n  - *Outcome*: A structured business insight report addressing a sample operational problem.\n- **Week 7: Portfolio Project Building**\n  - *Focus*: Synthesizing Excel, SQL, Python, and Power BI skills into an independent end-to-end portfolio project.\n  - *Outcome*: A fully documented GitHub repository featuring a live dashboard and data analysis report.\n- **Week 8: Resume Tuning & Interview Preparation**\n  - *Focus*: Tailoring your resume for Bengaluru fresher roles, practicing SQL/Excel technical interview questions, and mock case studies.\n  - *Outcome*: A finalized analytics resume and polished project portfolio ready for job applications.\n\n## 5. Project recommendations\n- **E-Commerce Sales & Profitability Dashboard**: \n  - *Skills demonstrated*: Advanced Excel, SQL extraction, and Power BI visualization.\n  - *Description*: Clean a multi-table sales dataset using SQL, perform calculations, and build an interactive Power BI dashboard tracking regional sales, top products, and profit margins.\n- **Customer Churn Analysis Tool**: \n  - *Skills demonstrated*: Python (Pandas/Seaborn), data cleaning, and exploratory data analysis.\n  - *Description*: Analyze customer demographic and service data in Python to identify churn drivers, handling missing values and generating visual insights.\n\n## 6. Sources\n- https://myjobcampus.com/jobs/ada-data-analyst-jobs-2026-freshers-bangalore\n- https://internshala.com/fresher-jobs/fresher-jobs/data-analyst-jobs-in-bangalore/fresher-jobs/fresher-jobs/data-analyst-jobs-in-bangalore/page-1\n- https://acciojob.com/blogs/latest/top-17-data-analytics-jobs-for-freshers-in-bangalore-in-2026\n- https://hexerhire.in/blog/data-analyst-fresher-jobs-2026\n- https://acciojob.com/blogs/latest/data-analyst-data-science-jobs-in-2026-complete-guide-to-the-market-salaries-opportunities-in-india"
}
```

## 6. Missing target role

**Expected behaviour:** HTTP 400: targetRole is required.

**Request**
```json
{
  "currentSkills": [
    "JavaScript"
  ],
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 400 (expected 400), 11 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "targetRole is required."
  ]
}
```

## 7. currentSkills is not an array of strings

**Expected behaviour:** HTTP 400: currentSkills must be an array of strings.

**Request**
```json
{
  "targetRole": "Backend Developer",
  "currentSkills": "Node.js",
  "experienceLevel": "Fresher",
  "location": "India"
}
```

**Response:** HTTP 400 (expected 400), 2 ms
```json
{
  "error": "Invalid request.",
  "details": [
    "currentSkills must be an array of strings."
  ]
}
```

---

7/7 requests returned the expected HTTP status.