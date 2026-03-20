# Data Architecture Specification
## AI-Adaptive Onboarding Engine

- **Version**: 1.2
- **Last Updated**: 2026-03-20
- **Database**: MongoDB 7.0
- **Layer Type**: Static seed data for MVP, read-heavy, no user-driven catalog writes

---

## 1. Overview

The adaptive logic of this product depends on three core data layers:

1. **Skill Taxonomy** — the canonical normalized vocabulary used across extraction, normalization, gap analysis, and roadmap generation
2. **Course Catalog** — the fixed list of modules the system is allowed to recommend
3. **Role Templates** — optional pre-seeded profiles for demo/testing and future P1 template selection

For the hackathon MVP, the taxonomy and catalog are the real backbone. Role templates are secondary and optional in runtime flow.

### MVP Data Strategy
- Taxonomy and catalog are treated as **system truth**
- Data is **read-only during runtime**
- User uploads never modify taxonomy or catalog
- Roadmap generation can only recommend courses that exist in the fixed catalog
- Unrecognized skills are surfaced but excluded from deterministic gap scoring unless mapped manually

### Storage Strategy
For MVP, these datasets may be:
- loaded directly from JSON seed files, or
- seeded into MongoDB at startup

Both are acceptable. The architecture should not depend on database complexity to work.

---

## 2. Core Data Stores

### 2.1 `skills`
**Purpose**: Canonical skill taxonomy used for normalization and comparison

**Why it exists**
Without a fixed skill vocabulary, resume skills and JD skills cannot be compared reliably.

**Recommended MVP size**
- **25–35 skills**
- Focus the **main demo** on one primary domain: software engineering / MERN-style onboarding
- Keep the schema and lookup model **cross-domain extensible**

**Schema**
```json
{
  "_id": "ObjectId",
  "skillId": "string",
  "canonicalName": "string",
  "aliases": ["string"],
  "domain": "string",
  "category": "string",
  "level": "foundational | intermediate | advanced",
  "isActive": "boolean",
  "createdAt": "ISODate"
}
```

**Example**
```json
{
  "_id": "64a1b2c3d4e5f6a7b8c9d0e1",
  "skillId": "react",
  "canonicalName": "React",
  "aliases": ["react", "react.js", "reactjs", "react js"],
  "domain": "frontend",
  "category": "javascript-framework",
  "level": "intermediate",
  "isActive": true,
  "createdAt": "2026-03-20T00:00:00Z"
}
```

**Indexes**
- `skillId` — unique
- `canonicalName` — unique
- `domain` — standard

**Important rule**
Do not rely on regex search for normalization in MVP.
Use:
1. lowercase
2. trim
3. punctuation cleanup
4. exact match against a precomputed alias map

That is faster and safer than regex guessing.

---

### 2.2 `courses`
**Purpose**: Fixed learning catalog used by the roadmap engine

**Why it exists**
This is the grounding layer. If a course is not here, it cannot be recommended.

**Recommended MVP size**
- **12–20 courses**
- Enough to cover demo gaps cleanly
- No fake breadth across unrelated domains

**Schema**
```json
{
  "_id": "ObjectId",
  "courseId": "string",
  "title": "string",
  "description": "string",
  "skillsCovered": ["skillId"],
  "prerequisites": ["courseId"],
  "domain": "string",
  "level": "beginner | intermediate | advanced",
  "durationHours": "number",
  "tags": ["string"],
  "isActive": "boolean",
  "createdAt": "ISODate"
}
```

**Example**
```json
{
  "_id": "64a1b2c3d4e5f6a7b8c9d0e2",
  "courseId": "react-fundamentals",
  "title": "React Fundamentals",
  "description": "Build component-based UIs using React, props, state, and hooks.",
  "skillsCovered": ["react"],
  "prerequisites": ["javascript-core"],
  "domain": "frontend",
  "level": "beginner",
  "durationHours": 10,
  "tags": ["react", "frontend", "ui"],
  "isActive": true,
  "createdAt": "2026-03-20T00:00:00Z"
}
```

**Indexes**
- `courseId` — unique
- `skillsCovered` — array index
- `domain` — standard
- `isActive` — standard

**Hard rules**
- Every roadmap item must exist in this collection
- Every `skillId` in `skillsCovered` must exist in `skills`
- Every prerequisite must reference a valid `courseId`
- No prerequisite cycles
- No chain deeper than 3 levels for MVP
- Every high-priority skill in demo scenarios must map to at least one active course

---

### 2.3 `roleTemplates` (Optional for MVP Runtime)
**Purpose**: Predefined role skill profiles for demo shortcuts and future P1 template selector

**Why it exists**
Useful for testing and demos. Not required for the primary upload-JD flow.

**Recommended MVP size**
- **2–3 templates max**
- Example:
  - Frontend Developer
  - Backend Developer
  - Full Stack Developer

**Schema**
```json
{
  "_id": "ObjectId",
  "templateId": "string",
  "title": "string",
  "domain": "string",
  "requiredSkills": [
    {
      "skillId": "string",
      "importance": "required | preferred",
      "targetLevel": "beginner | intermediate | advanced"
    }
  ],
  "description": "string",
  "isActive": "boolean",
  "createdAt": "ISODate"
}
```

**Example**
```json
{
  "_id": "64a1b2c3d4e5f6a7b8c9d0e3",
  "templateId": "full-stack-engineer",
  "title": "Full Stack Engineer",
  "domain": "software-engineering",
  "requiredSkills": [
    { "skillId": "javascript", "importance": "required", "targetLevel": "advanced" },
    { "skillId": "react", "importance": "required", "targetLevel": "intermediate" },
    { "skillId": "nodejs", "importance": "required", "targetLevel": "intermediate" },
    { "skillId": "mongodb", "importance": "required", "targetLevel": "intermediate" },
    { "skillId": "docker", "importance": "preferred", "targetLevel": "beginner" }
  ],
  "description": "MERN-oriented full stack engineering role used for demo and seeded testing.",
  "isActive": true,
  "createdAt": "2026-03-20T00:00:00Z"
}
```

**Indexes**
- `templateId` — unique
- `domain` — standard
- `isActive` — standard

---

### 2.4 `analysisResults` (Optional Session Persistence)
**Purpose**: Optional short-lived storage for one analysis result

**Why it exists**
Useful only if you want:
- page refresh persistence
- shareable analysis result
- result retrieval after analysis

This is **not required** for a stateless MVP.

**Schema**
```json
{
  "_id": "ObjectId",
  "sessionId": "string",
  "candidateSkills": [{ "skillId": "string", "canonicalName": "string", "level": "string" }],
  "roleSkills": [{ "skillId": "string", "canonicalName": "string", "importance": "string" }],
  "matchedSkills": [{ "skillId": "string", "canonicalName": "string" }],
  "weakSkills": [{ "skillId": "string", "canonicalName": "string" }],
  "missingSkills": [{ "skillId": "string", "canonicalName": "string" }],
  "uncoveredGaps": [{ "skillId": "string", "canonicalName": "string" }],
  "roadmap": [
    {
      "courseId": "string",
      "title": "string",
      "skillsAddressed": ["skillId"],
      "reasoning": "string",
      "order": "number"
    }
  ],
  "meta": {
    "gapCount": "number",
    "coveragePercent": "number",
    "roadmapLength": "number",
    "totalRoadmapDurationHours": "number",
    "isTruncated": "boolean",
    "unrecognizedCandidateSkills": ["string"],
    "unrecognizedRoleSkills": ["string"],
    "extractionMode": "llm | fallback"
  },
  "createdAt": "ISODate",
  "expiresAt": "ISODate"
}
```

**Indexes**
- `sessionId` — unique
- `expiresAt` — TTL index

**MVP decision**
Only implement this if the core analysis flow is already working.

---

## 3. Data Relationships

```text
skills
  └── referenced by courses.skillsCovered[]
  └── referenced by roleTemplates.requiredSkills[].skillId
  └── used by normalization layer
  └── used by gap engine

courses
  └── self-references courses.prerequisites[]
  └── referenced by roadmap generation
  └── grounded source of all valid recommendations

roleTemplates
  └── optional shortcut to role requirements
  └── may carry `importance` and optional `targetLevel` metadata
  └── not required for main JD-upload flow

analysisResults
  └── optional storage of full analysis output
  └── not required for deterministic roadmap generation
```

---

## 4. Recommended MVP Taxonomy Distribution

For the hackathon MVP, keep the taxonomy narrow and relevant for the main demo while keeping the schema extensible across domains.

| Domain | Example Skills | Min Count |
|--------|----------------|-----------|
| `frontend` | HTML, CSS, JavaScript, React, Redux, Tailwind | 8 |
| `backend` | Node.js, Express, REST API, Authentication, Validation | 8 |
| `database` | MongoDB, Mongoose, SQL basics | 4 |
| `workflow` | Git, GitHub, Postman, Deployment, Docker | 5 |
| `testing` | Jest, Unit Testing | 2 |
| **Total** |  | **27+** |

This is enough for:
- believable MERN/full-stack onboarding logic
- short seed time
- judge-friendly demo coverage
- low implementation risk

---

## 5. Recommended MVP Course Catalog Coverage

| Domain | Min Courses | Notes |
|--------|-------------|-------|
| `frontend` | 4 | React/UI progression |
| `backend` | 4 | Node/Express/API progression |
| `database` | 2 | MongoDB + schema basics |
| `workflow` | 2 | Git + deployment |
| `testing` | 1 | Jest basics |
| **Total** | **13+** | enough for MVP |

### Example course progression
```text
javascript-core
  └── react-fundamentals
       └── react-state-management

javascript-core
  └── nodejs-fundamentals
       └── express-api-development
            └── api-validation-error-handling

nodejs-fundamentals
  └── mongodb-data-modeling

git-team-workflow
docker-deployment-basics
jest-testing-basics
```

This is the right size for a hackathon demo.
Anything much larger is time-wasting decoration.

---

## 6. Seed File Structure

```text
/backend
  /data
    skills.seed.json
    courses.seed.json
    roleTemplates.seed.json   # optional
  /scripts
    validateCatalog.js
    seed.js                   # optional if using MongoDB
```

### Preferred MVP approach
- Keep JSON seed files as the editable source of truth
- Load them into memory or seed them into MongoDB
- Do not make the app dependent on admin CRUD flows

---

## 7. Seed Validation Rules

Validation must run before demo usage.

### Skills validation
- `skillId` must be unique
- `canonicalName` must be unique
- no duplicate normalized aliases across skills
- every skill must have an active flag

### Courses validation
- `courseId` must be unique
- every referenced `skillId` must exist
- every prerequisite `courseId` must exist
- no cycle in prerequisite graph
- no chain depth > 3
- inactive courses must never appear in recommendations

### Role templates validation
- optional for MVP
- every required `skillId` must exist
- every template must have at least 3 required skills

### Demo safety validation
- every skill gap produced by sample demo inputs must map to at least one active course, or be intentionally marked as uncovered

---

## 8. Seed Execution Order

```text
1. Load skills seed file
2. Validate aliases and uniqueness
3. Load courses seed file
4. Validate course-to-skill references
5. Validate prerequisite graph and depth
6. Load role templates if used
7. Run demo safety validation
8. Print summary counts and errors
9. Stop immediately on any fatal validation issue
```

---

## 9. Runtime Data Access Patterns

| Operation | Source | Pattern |
|-----------|--------|---------|
| Normalize raw skill | in-memory alias map or `skills` | exact lookup on normalized alias |
| Fetch full taxonomy | JSON or `skills` | full load at startup |
| Find courses for one skill | JSON or `courses` | filter active courses where `skillsCovered` contains skillId |
| Find courses for multiple skills | JSON or `courses` | filter active courses where `skillsCovered` intersects skillIds |
| Fetch course prerequisites | JSON or `courses` | resolve `prerequisites[]` by `courseId` |
| Fetch template by ID | JSON or `roleTemplates` | exact `templateId` lookup |
| Save session result | `analysisResults` | optional `insertOne` |
| Load session result | `analysisResults` | optional exact `sessionId` lookup |

### Important runtime rule
Do not repeatedly query the DB for static taxonomy/catalog data during one analysis.
Load once, cache in memory, and use deterministic logic on top of that.

---

## 10. Environment Variables

```bash
MONGODB_URI=mongodb://localhost:27017/onboarding-engine
DB_NAME=onboarding-engine
SEED_ON_STARTUP=true
USE_JSON_DATA_FALLBACK=true
```

### Meaning
- `SEED_ON_STARTUP=true` → seed MongoDB from JSON on boot
- `USE_JSON_DATA_FALLBACK=true` → allow app to run from JSON if DB seed is skipped or unavailable

---

## 11. Non-Negotiable MVP Rules

- Taxonomy and catalog are read-only at runtime
- Recommendations must be 100% catalog-grounded
- Unrecognized skills cannot silently affect scoring
- Uncovered gaps must be surfaced, not hidden
- Data breadth must stay narrow enough for reliable demo validation
- One well-covered demo domain beats fake multi-domain breadth
- Cross-domain extensibility should live in the schema and service boundaries, not in bloated seed data

---

## 12. Builder Notes

### What matters most
- taxonomy quality
- course coverage for demo gaps
- clean prerequisite graph
- simple normalization logic
- deterministic lookup behavior

### What does not matter for MVP
- huge multi-domain taxonomy
- external providers and URLs
- admin editing interfaces
- fancy persistence
- database overengineering

### Final recommendation
Treat this data architecture as a **grounding layer**, not as the main product.
The main product value still comes from:
1. normalization
2. gap scoring
3. roadmap ordering
4. reasoning trace
