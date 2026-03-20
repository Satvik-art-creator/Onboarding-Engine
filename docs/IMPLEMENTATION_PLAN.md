# Implementation Plan
## AI-Adaptive Onboarding Engine

- **Version**: 1.2
- **Last Updated**: 2026-03-20
- **Timeline**: 48-hour hackathon sprint
- **Philosophy**: Build the truth first. Data layer first. Deterministic engine second. Extraction third. API fourth. UI last. Never build a layer before the layer beneath it actually works.

---

## Build Order Overview

| Phase | Name | Time Block | Depends On |
|-------|------|------------|------------|
| 1 | Project Setup & Structure | Hours 0–2 | Nothing |
| 2 | Data Layer — Taxonomy + Catalog + Validation | Hours 2–8 | Phase 1 |
| 3 | Algorithm — Isolated, No HTTP | Hours 8–16 | Phase 2 |
| 4 | Extraction Service + Parser | Hours 16–22 | Phases 2 + 3 |
| 5 | Backend API — Routes + Wiring | Hours 22–30 | Phases 3 + 4 |
| 6 | Frontend — Components + Integration | Hours 30–40 | Phase 5 |
| 7 | Polish, Edge Cases + Demo Prep | Hours 40–48 | Phase 6 |

**Hard rule**: do not skip ahead because the later layers depend on the earlier ones being correct. Fake progress is how hackathon builds collapse.

---

## What changed from the older plan

The previous plan had several mismatches against the newer source-of-truth docs:
- it assumed a **5-day sprint**, while your actual build window is **48 hours**
- it treated **MongoDB as mandatory**, while the latest architecture allows **Mongo preferred, validated JSON fallback supported**
- it still used older gap language like `confirmedSkills` / `gapSkills` in places where newer docs use **matched / weak / missing / uncoveredGaps**
- it still exposed extra catalog endpoints as if they were core, while the latest backend keeps the route surface tighter
- it assumed **LLM-only extraction**, while the newer design is **LLM-first with deterministic fallback**
- it still referenced older error behavior where sparse extraction could limp through instead of failing cleanly

This version fixes that.

---

## Phase 1 — Project Setup & Structure

**Hours 0–2**
**Goal**: running skeleton with clean folder structure and no fake complexity.

---

### Step 1.1 — Initialize Repository

```bash
mkdir onboarding-engine && cd onboarding-engine
git init
printf "node_modules
.env
dist
.DS_Store
coverage
" > .gitignore
```

---

### Step 1.2 — Initialize Backend

```bash
mkdir backend && cd backend
npm init -y

npm install   express@4.18.2   multer@1.4.5-lts.1   express-rate-limit@7.2.0   cors@2.8.5   helmet@7.1.0   morgan@1.10.0   pdf-parse@1.1.1   dotenv@16.4.1   uuid@9.0.1

# Only install mongoose if you are actually using Mongo persistence
npm install mongoose@8.2.1

# Provider SDKs
npm install openai@4.29.0 groq-sdk@0.3.3

# Dev dependencies
npm install --save-dev nodemon@3.0.3 jest@29.7.0
cd ..
```

Add to `backend/package.json`:
```json
{
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js",
    "seed": "node scripts/seed.js",
    "validate": "node scripts/validateCatalog.js",
    "test": "jest --runInBand"
  }
}
```

### Brutal correction
Drop `express-validator` unless you actually need it. Your current request validation is too simple to justify extra plumbing.

---

### Step 1.3 — Initialize Frontend

```bash
npm create vite@5.1.4 frontend -- --template react
cd frontend
npm install lucide-react@0.383.0
npm install --save-dev tailwindcss@3.4.1 postcss@8.4.35 autoprefixer@10.4.17
npx tailwindcss init -p
cd ..
```

Update `frontend/tailwind.config.js`:
```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {} },
  plugins: []
}
```

---

### Step 1.4 — Create Directory Structure

```bash
mkdir -p backend/routes backend/services backend/middleware backend/utils backend/models backend/data backend/scripts
touch backend/routes/analyze.js
touch backend/services/extractionService.js
touch backend/services/adaptivePathingService.js
touch backend/services/catalogService.js
touch backend/middleware/validateUpload.js
touch backend/middleware/rateLimiter.js
touch backend/utils/fileParser.js
touch backend/scripts/seed.js
touch backend/scripts/validateCatalog.js

mkdir -p frontend/src/components frontend/src/api
touch frontend/src/components/Header.jsx
touch frontend/src/components/UploadForm.jsx
touch frontend/src/components/ProcessingState.jsx
touch frontend/src/components/SkillsPanel.jsx
touch frontend/src/components/RoadmapView.jsx
touch frontend/src/components/RoadmapCard.jsx
touch frontend/src/components/ErrorBanner.jsx
touch frontend/src/api/api.js
```

### Important correction
Do not create model files you do not need. If you go JSON-first and skip Mongo, empty model files are just noise.

---

### Step 1.5 — Create `.env` Files

`backend/.env`
```bash
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173

# Data source
ENABLE_MONGO=false
MONGODB_URI=mongodb://localhost:27017/onboarding-engine
DB_NAME=onboarding-engine

# Optional persistence
ENABLE_SESSION_PERSISTENCE=false

# Extraction
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini
GROQ_API_KEY=gsk_your-key-here
GROQ_MODEL=llama3-70b-8192
```

`frontend/.env`
```bash
VITE_API_BASE_URL=http://localhost:5000
```

### Why this is better
The older env shape assumed Mongo is always required. That is bad for a hackathon. Your app should still work with validated JSON seed files even if Mongo setup wastes time.

---

### Step 1.6 — Minimal `server.js` Skeleton

```javascript
require('dotenv').config()

const express = require('express')
const helmet = require('helmet')
const cors = require('cors')
const morgan = require('morgan')

const app = express()

app.use(morgan('dev'))
app.use(helmet())
app.use(cors({ origin: process.env.CORS_ORIGIN, methods: ['GET', 'POST'] }))
app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    data: {
      api: 'up',
      persistence: process.env.ENABLE_SESSION_PERSISTENCE === 'true' ? 'enabled' : 'disabled'
    },
    error: null,
    warnings: []
  })
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({
    success: false,
    status: 'ERROR',
    data: null,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'Unexpected error'
    },
    warnings: []
  })
})

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`)
})
```

### Phase 1 Success Criteria
- [ ] backend starts locally
- [ ] frontend starts locally
- [ ] `/api/health` returns standard response envelope
- [ ] folders exist
- [ ] `.env` files created

---

## Phase 2 — Data Layer: Taxonomy + Catalog + Validation

**Hours 2–8**
**Goal**: a validated taxonomy and course catalog that the engine can trust.

### Build target
For the hackathon, stop pretending breadth beats quality. One well-covered demo domain with cross-domain-extensible schema is stronger than shallow fake breadth.

### Required files
- `backend/data/skills.seed.json`
- `backend/data/courses.seed.json`
- `backend/data/roleTemplates.seed.json` (optional helper, not core dependency)

### Minimum practical target
- **skills**: 45–70 solid entries
- **courses**: 25–40 strong entries
- **role templates**: 3–6 demo-friendly templates

That is enough if the mapping quality is real. The older “70 skills / 55 courses / 6 roles no matter what” target is fine only if you can actually author them well. Garbage seed data will kill the demo faster than smaller seed data.

---

### Step 2.1 — Author Seed Files

Skill example:
```json
{
  "skillId": "react",
  "canonicalName": "React",
  "aliases": ["React.js", "ReactJS", "React JS"],
  "domain": "frontend",
  "category": "javascript-frameworks",
  "level": "intermediate"
}
```

Course example:
```json
{
  "courseId": "docker-essentials",
  "title": "Docker Essentials",
  "description": "Covers Docker fundamentals for containerized application workflows.",
  "skillsCovered": ["docker"],
  "prerequisites": [],
  "domain": "workflow",
  "level": "beginner",
  "durationHours": 8,
  "tags": ["containers", "deployment"],
  "provider": "Internal",
  "url": null,
  "isActive": true
}
```

Role template example:
```json
{
  "templateId": "junior-fullstack-engineer",
  "title": "Junior Full Stack Engineer",
  "domain": "software-engineering",
  "requiredSkills": [
    { "skillId": "react", "importance": "required" },
    { "skillId": "nodejs", "importance": "required" },
    { "skillId": "postgresql", "importance": "required" },
    { "skillId": "docker", "importance": "preferred", "targetLevel": "beginner" }
  ],
  "description": "Entry-level full stack engineering role."
}
```

---

### Step 2.2 — Build `validateCatalog.js`

Validation rules:
- no duplicate `skillId`
- no duplicate alias across skills
- every `skillsCovered` reference exists in taxonomy
- every prerequisite course exists
- no prerequisite cycles
- no prerequisite chain longer than 3 levels
- every role template skill exists in taxonomy

If this script fails, fix the data before touching the algorithm.

---

### Step 2.3 — Optional `seed.js`

Only needed if you actually use Mongo. If using JSON-first for speed, `validateCatalog.js` matters more than `seed.js`.

### Phase 2 Success Criteria
- [ ] validation passes cleanly
- [ ] no broken references
- [ ] no cycles
- [ ] at least 3 role/JD demo scenarios are supported by the catalog
- [ ] core gaps in your planned demo can all map to real courses

---

## Phase 3 — Algorithm: Isolated, No HTTP

**Hours 8–16**
**Goal**: full deterministic engine works before any API or UI wiring.

---

### Required functions in `adaptivePathingService.js`

Build in this order:
1. `normalizeSkills()`
2. `computeGap()`
3. `mapGapsToCourses()`
4. `resolvePrerequisites()`
5. `topologicalSort()`
6. `generateReasoningTrace()`
7. `runAnalysis()`

---

### Step 3.1 — Build `catalogService.js`

This service should support both data-source modes:
- Mongo preferred
- validated JSON fallback supported

Public contract:
```javascript
async function getTaxonomy() {}
async function findCoursesBySkill(skillId) {}
async function getCourseById(courseId) {}
async function getCoursesByIds(courseIds) {}
async function saveSession(result) {}
async function getSession(sessionId) {}
```

### Brutal truth
If `catalogService` mixes query logic and pathing logic, your structure is already rotting.

---

### Step 3.2 — Build `normalizeSkills()`

Input:
```javascript
normalizeSkills(rawSkills, taxonomy)
```

Output should include:
- normalized taxonomy matches
- unrecognized skills list

This must be pure and deterministic.

---

### Step 3.3 — Build `computeGap()`

This must output at least:
- `matchedSkills`
- `weakSkills`
- `missingSkills`
- `coveragePercent`
- `gapCount`

The older implementation examples using only `confirmedSkills` and `gapSkills` are behind the newer docs. Fix that now, not later.

---

### Step 3.4 — Build `mapGapsToCourses()`

Input should prioritize:
- missing skills first
- weak skills second
- required importance over preferred
- best-fit course selection only

Also output:
- `uncoveredGaps`

No fake fallback courses. If a gap has no mapped course, surface it honestly.

---

### Step 3.5 — Build `resolvePrerequisites()`

Recursive or DFS-based. Must:
- avoid duplicates
- avoid cycles
- place prerequisites before dependents

---

### Step 3.6 — Build `topologicalSort()`

Use Kahn’s algorithm or equivalent deterministic ordering.

---

### Step 3.7 — Build `generateReasoningTrace()`

Each roadmap item gets one visible reason string. It should reference one or more of:
- missing skill
- weak skill
- role priority
- prerequisite dependency

No LLM generation here. Template logic only.

---

### Step 3.8 — Build `runAnalysis()`

Final output shape must align with newer docs:

```json
{
  "status": "OK",
  "candidateSkills": [],
  "roleSkills": [],
  "matchedSkills": [],
  "weakSkills": [],
  "missingSkills": [],
  "uncoveredGaps": [],
  "roadmap": [],
  "meta": {
    "gapCount": 0,
    "coveragePercent": 0,
    "roadmapLength": 0,
    "totalRoadmapDurationHours": 0,
    "isTruncated": false,
    "unrecognizedCandidateSkills": [],
    "unrecognizedRoleSkills": [],
    "extractionMode": "llm"
  }
}
```

### Phase 3 Success Criteria
- [ ] `normalizeSkills()` works on alias cases
- [ ] `computeGap()` returns matched / weak / missing correctly
- [ ] prerequisite resolution works
- [ ] roadmap items are ordered correctly
- [ ] every roadmap item has reasoning
- [ ] no HTTP dependency
- [ ] no LLM call anywhere in this service

---

## Phase 4 — Extraction Service + Parser

**Hours 16–22**
**Goal**: structured extraction works, and bad extraction fails honestly.

---

### Step 4.1 — Build `fileParser.js`

Rules:
- accept PDF and TXT only
- parse text
- if extracted text is too sparse, throw `FILE_PARSE_ERROR`

### Step 4.2 — Build `extractionService.js`

Required behavior:
- LLM-first structured extraction
- validate JSON/schema
- retry once on transient/provider failure
- retry once on parse failure if useful
- deterministic fallback extraction if provider or response fails
- throw `LLM_UNAVAILABLE` only if provider fails and fallback also cannot recover
- throw `EXTRACTION_TOO_SPARSE` or `JD_TOO_SPARSE` when normalized usable skill output is too weak

Required return:
```javascript
{
  resumeSkills: [],
  jdSkills: [],
  extractionMode: 'llm' // or 'fallback'
}
```

### Brutal correction
The older plan treated invalid LLM output as pure failure. That is too brittle. Your newer design already expects deterministic fallback. Use it.

### Phase 4 Success Criteria
- [ ] file parser works on real PDF/TXT
- [ ] extraction returns arrays of strings
- [ ] extraction mode is surfaced
- [ ] fallback mode works
- [ ] sparse extraction fails cleanly, not as fake success

---

## Phase 5 — Backend API: Routes + Wiring

**Hours 22–30**
**Goal**: one clean end-to-end API route working, plus health check.

### Core routes
- `POST /api/analyze`
- `GET /api/health`

### Optional routes
- `GET /api/results/:sessionId` only if persistence is enabled
- `GET /api/catalog/summary` only if the UI/demo actually needs it

### Brutal correction
The older plan treated `/api/catalog/skills` and `/api/catalog/courses` like core endpoints. They are not. They are demo/debug extras unless your frontend really needs them.

---

### Step 5.1 — Build middleware

`validateUpload.js`
- supports `mode=file` and `mode=text`
- requires both resume and job description
- returns `MISSING_INPUT` on missing content
- returns `INVALID_MODE` on bad mode

`rateLimiter.js`
- protect `POST /api/analyze`
- 429 on abuse

---

### Step 5.2 — Build `routes/analyze.js`

Execution order:
1. upload parse
2. request validation
3. rate limit
4. file parse or text load
5. extraction
6. deterministic analysis
7. optional session save
8. response envelope

Success envelope:
```json
{
  "success": true,
  "status": "OK",
  "data": {},
  "error": null,
  "warnings": []
}
```

Failure envelope:
```json
{
  "success": false,
  "status": "ERROR",
  "data": null,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message"
  },
  "warnings": []
}
```

### Critical sync rule
`NO_GAP_FOUND` is a valid **200 success**, not an error.
Sparse extraction is **not** a success.

---

### Step 5.3 — Update `server.js`

Use the full latest backend structure:
- `morgan`
- `helmet`
- `cors`
- `express.json()`
- route mount
- global error handler

### Phase 5 Success Criteria
- [ ] health route works
- [ ] analyze route works in text mode
- [ ] analyze route works in file mode
- [ ] missing inputs fail with standard envelope
- [ ] sparse extraction fails with standard envelope
- [ ] no-gap returns 200 success
- [ ] optional persistence does not break success flow when disabled

---

## Phase 6 — Frontend: Components + Integration

**Hours 30–40**
**Goal**: browser flow works cleanly from input to result.

### Build order
1. `Header`
2. `ProcessingState`
3. `ErrorBanner`
4. `RoadmapCard`
5. `RoadmapView`
6. `SkillsPanel`
7. `UploadForm`
8. `api.js`
9. `App.jsx`

### Important sync corrections
- frontend must support **file mode and text mode**
- frontend must show **weak** separately from **missing**
- `uncoveredGaps` naming must match the backend
- loading screen must not promise fake timing
- no-gap state should show success without forcing roadmap cards

---

### Step 6.1 — Static components first

Build with mock props before wiring fetch calls.

### Step 6.2 — `SkillsPanel.jsx`

Must visibly show:
- candidate skills
- role skills
- matched skills
- weak skills
- missing skills
- coverage summary

### Step 6.3 — `UploadForm.jsx`

Must validate:
- required input
- file type
- file size
- minimum text length in text mode

### Step 6.4 — `api.js`

Use `FormData`.
Do **not** manually set multipart content type.

### Step 6.5 — `App.jsx`

Top-level states:
- `idle`
- `loading`
- `results`
- `error`

### Phase 6 Success Criteria
- [ ] analyze flow works in browser
- [ ] no console errors
- [ ] all roadmap cards have reasoning
- [ ] no-gap path renders correctly
- [ ] error path renders correctly
- [ ] reset path returns to upload state
- [ ] frontend response handling matches latest backend contract

---

## Phase 7 — Polish, Edge Cases + Demo Prep

**Hours 40–48**
**Goal**: stop coding random extras and make the demo not embarrass you.

---

### Step 7.1 — Edge-case test matrix

| Case | Expected |
|------|----------|
| invalid file type | inline/client rejection or API 400 |
| file > 5MB | rejection |
| scanned/image PDF | `FILE_PARSE_ERROR` |
| sparse resume | `EXTRACTION_TOO_SPARSE` |
| no skill gaps | `NO_GAP_FOUND` success state |
| uncovered gap | surfaced clearly in results |
| long roadmap | truncation note if applied |
| provider failure | fallback mode or `LLM_UNAVAILABLE` |

### Step 7.2 — Prepare 3 demo scenarios

Use three scenarios only. Rehearse them hard instead of pretending you need ten.

1. stronger candidate, short roadmap
2. weaker candidate, longer roadmap
3. same candidate, different role or adjacent domain role

### Step 7.3 — Validate before demo

```bash
cd backend && npm run validate
```

### Step 7.4 — Cleanup

- remove junk logs
- confirm `.env` not committed
- confirm seed files exist
- confirm README is accurate
- confirm demo inputs are saved and reusable

### Phase 7 Success Criteria
- [ ] three demo scenarios produce visibly different outputs
- [ ] validation passes
- [ ] no secrets committed
- [ ] reasoning trace visible everywhere
- [ ] app starts cleanly from scratch

---

## Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| catalog too weak | High | design demo JDs around real seeded coverage |
| LLM output invalid | High | strict schema validation + deterministic fallback |
| sparse extraction | High | fail clearly, allow text input mode |
| prerequisite cycle | High | validate catalog before demo |
| Mongo setup wastes time | Medium | keep validated JSON fallback ready |
| UI gets bloated | Medium | keep only the sections judges need |
| scope creep | High | freeze P0 and cut anything decorative |

---

## Final Build Priorities

If you are running behind, cut in this order:
1. optional persistence
2. extra catalog/debug routes
3. role template extras
4. visual polish beyond clarity
5. Dockerization

Do **not** cut:
1. taxonomy quality
2. deterministic roadmap engine
3. reasoning trace
4. honest error handling
5. end-to-end demo flow

---

## MVP Complete When

- [ ] P0 behavior works end to end
- [ ] same input gives same roadmap
- [ ] zero hallucinated courses
- [ ] every roadmap item has reasoning
- [ ] no-gap path works
- [ ] sparse extraction fails honestly
- [ ] three demo scenarios work
- [ ] repo is clean
- [ ] app can be started and demoed without improvising excuses
