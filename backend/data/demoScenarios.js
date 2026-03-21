/**
 * Demo Scenarios (Updated for expanded seed data)
 */

const DEMO_SCENARIOS = [
  {
    name: 'Scenario 1 — Strong Match (NO_GAP_FOUND)',
    description: 'Senior backend engineer applying for Senior Backend role. Expect 100% coverage.',
    resume: `Senior Backend Engineer with 5 years experience.
Expert in Python, PostgreSQL, Docker, and CI/CD pipelines.
Built microservices architecture using message queues.
Strong experience with System Design, REST API, and Authentication.
Proficient in Unit Testing, Linux, and Git.`,
    jd: `Seeking a Senior Software Engineer for backend team.
Required: Python, System Design, Microservices, PostgreSQL, Docker, CI/CD, Authentication, Unit Testing.
Preferred: Message Queues, kubernetes, caching.`
  },
  {
    name: 'Scenario 2 — Significant Gaps (full roadmap)',
    description: 'Data Analyst applying for Machine Learning role. Expect multi-course roadmap with prerequisites.',
    resume: `Data Analyst with 2 years of experience analyzing business data.
Proficient in SQL, Excel, and Data Visualization using Tableau.
Experience with basic statistics and python.`,
    jd: `Hiring a Data Scientist / ML Engineer.
Required: python, sql, statistics, pandas, numpy, machine learning, scikit-learn.
Must be able to clean data, build models, and deploy them.`
  },
  {
    name: 'Scenario 3 — Uncovered Gaps (catalog limitation)',
    description: 'Operations Manager applying for DevOps role. Some overlapping skills, but missing core tech + uncovered skills (Rust, C++).',
    resume: `Operations Manager with 5 years experience leading teams.
Strong Project Management, Budgeting, and Process Improvement skills.
Familiar with basic linux OS commands, Agile delivery, and vendor management.
Excellent communication and team leadership.`,
    jd: `DevOps Engineer needed.
Required: linux, docker, cicd, cloud fundamentals, bash, version control, monitoring.
Preferred: kubernetes, c++, rust, cryptography.`
  }
]

module.exports = DEMO_SCENARIOS
