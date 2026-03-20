# System Architecture & Data Flow
## AI-Adaptive Onboarding Engine

- **Version**: 1.2
- **Last Updated**: 2026-03-20
- **Pattern**: Monolithic MERN — single backend service, single frontend SPA
- **Principle**: AI is used for structured extraction only. Normalization, gap analysis, roadmap generation, and reasoning are deterministic.
- **Architectural Goal**: Keep the core app powerful and extensible without adding fragile infrastructure.

---

## 1. High-Level Architecture

```text
┌──────────────────────────────────────────────────────────────────┐
│                        BROWSER (Client)                          │
│                                                                  │
│   React SPA — Vite — Tailwind CSS                                │
│                                                                  │
│   ┌──────────────┐  ┌─────────────────┐  ┌──────────────────┐   │
│   │  UploadForm  │  │   SkillsPanel   │  │   RoadmapView    │   │
│   │  (resume+JD) │  │ (skills + gaps) │  │ (ordered+trace)  │   │
│   └──────┬───────┘  └────────┬────────┘  └──────────────────┘   │
│          │                   │                                    │
└──────────┼───────────────────┼────────────────────────────────────┘
           │ POST multipart    │ JSON response
           │                   │
┌──────────▼───────────────────▼────────────────────────────────────┐
│                    BACKEND (Node.js + Express)                    │
│                                                                   │
│  ┌─────────────────────┐   ┌──────────────────────────────────┐  │
│  │    Middleware Stack  │   │          Service Layer           │  │
│  │  morgan             │   │                                  │  │
│  │  helmet             │   │  extractionService.js            │  │
│  │  cors               │   │    ├── LLM extraction (primary)  │  │
│  │  multer             │   │    └── deterministic fallback    │  │
│  │  express-rate-limit │   │                                  │  │
│  └─────────────────────┘   │  adaptivePathingService.js       │  │
│                             │    ├── normalizeSkills()         │  │
│  ┌─────────────────────┐   │    ├── computeGap()              │  │
│  │    Route Layer       │   │    ├── mapGapsToCourses()        │  │
│  │  POST /api/analyze  │   │    ├── resolvePrerequisites()    │  │
│  │  GET  /api/health   │   │    ├── topologicalSort()         │  │
│  └─────────────────────┘   │    └── generateReasoningTrace()  │  │
│                             │                                  │  │
│                             │  catalogService.js               │  │
│                             │    ├── JSON or Mongo source      │  │
│                             │    └── validated seed access     │  │
│                             └──────────────────────────────────┘  │
└─────────────────────────────────────┬─────────────────────────────┘
                                      │
                 ┌────────────────────▼───────────────────────┐
                 │           Data Source Layer                 │
                 │                                            │
                 │  Preferred: MongoDB 7.0                    │
                 │  Fallback: validated JSON seed files       │
                 │                                            │
                 │  skills                                    │
                 │  courses                                   │
                 │  roleTemplates (optional runtime helper)   │
                 │  analysisResults (optional persistence)    │
                 └────────────────────────────────────────────┘
                                      │
                 ┌────────────────────▼───────────────────────┐
                 │           External LLM Provider             │
                 │                                            │
                 │   OpenAI GPT-4o OR Groq Llama model        │
                 │                                            │
                 │   Input: resume text + JD text             │
                 │   Output: { resumeSkills[], jdSkills[] }   │
                 │   Constraint: JSON only — no free text     │
                 └────────────────────────────────────────────┘
```

---

## 2. Architecture Decisions

### What is core
- resume + JD ingestion
- structured skill extraction
- normalization against fixed taxonomy
- deterministic weighted gap analysis
- deterministic catalog-bound roadmap generation
- prerequisite-aware ordering
- deterministic reasoning trace
- extensible schema for later cross-domain growth

### What is optional
- session persistence
- role template picker
- Docker-based local setup
- MongoDB as runtime storage if validated JSON is sufficient for demo stability

### What is explicitly not allowed
- LLM-generated roadmap steps
- LLM-generated reasoning traces
- free-text recommendation logic outside the catalog
- hidden scoring logic that cannot be explained to judges

---

## 3. Component Breakdown

### 3.1 Frontend Components

| Component | File | Responsibility |
|-----------|------|---------------|
| App | `App.jsx` | Global state owner. Controls screen transitions and response rendering. |
| Header | `Header.jsx` | Branding and title only. |
| UploadForm | `UploadForm.jsx` | Resume upload, JD upload/paste, client-side validation, submit action. |
| ProcessingState | `ProcessingState.jsx` | Loading state while parsing/extraction/analysis runs. |
| SkillsPanel | `SkillsPanel.jsx` | Renders candidate skills, role skills, matched/weak/missing skills, coverage stats. |
| RoadmapView | `RoadmapView.jsx` | Renders ordered roadmap, uncovered gaps, truncation notice if applicable. |
| RoadmapCard | `RoadmapCard.jsx` | Single course item with metadata and reasoning trace. |
| ErrorBanner | `ErrorBanner.jsx` | Error state with actionable message and retry/reset option. |
| api.js | `api/api.js` | Central HTTP client for backend communication. |

### 3.2 Backend Modules

| Module | File | Responsibility |
|--------|------|---------------|
| Entry Point | `server.js` | App init, middleware registration, route mounting, data source startup. |
| Analyze Route | `routes/analyze.js` | Handles `POST /api/analyze`, formats response, maps failures to structured API errors. |
| Extraction Service | `services/extractionService.js` | Primary LLM extraction + deterministic fallback extraction. Enforces schema output. |
| Pathing Service | `services/adaptivePathingService.js` | Deterministic analysis pipeline. |
| Catalog Service | `services/catalogService.js` | Loads and serves skills, courses, and optional templates from JSON or MongoDB. |
| File Parser | `utils/fileParser.js` | Extracts text from PDF or TXT input. |
| Upload Validator | `middleware/validateUpload.js` | Checks required fields, file type, file size, and text-mode input validity. |
| Skill Model | `models/Skill.js` | Optional Mongo schema. |
| Course Model | `models/Course.js` | Optional Mongo schema. |
| RoleTemplate Model | `models/RoleTemplate.js` | Optional Mongo schema. |
| Analysis Result Model | `models/AnalysisResult.js` | Optional short-lived persistence schema. |
| Seed Script | `scripts/seed.js` | Validates and inserts seed data when using MongoDB. |
| Validate Script | `scripts/validateCatalog.js` | Read-only integrity validation before demo use. |

---

## 4. End-to-End Data Flow

Every step below is sequential. Each stage has one job and one clear output.

```text
Step 1  User provides:
        - resume file
        - JD file OR pasted JD text

Step 2  Client-side validation
        - resume required
        - JD required
        - allowed file types: PDF, TXT
        - max file size: 5MB
        - pasted JD must meet minimum text length
        - invalid input stops here with inline feedback

Step 3  Frontend sends POST /api/analyze
        Content-Type: multipart/form-data
        Body:
        {
          resume: File,
          jobDescription: File | string,
          mode: "file" | "text"
        }

Step 4  Middleware executes
        morgan -> helmet -> cors -> multer -> validateUpload -> rate-limit
        - invalid request returns structured 4xx/429 response

Step 5  fileParser.js extracts plain text
        - PDF -> pdf-parse
        - TXT -> utf8 decode
        - empty / near-empty text returns FILE_PARSE_ERROR

Step 6  extractionService.js runs extraction layer
        Primary path:
        - call LLM with strict JSON-only extraction prompt

        Fallback path:
        - if provider unavailable or invalid output
        - run deterministic alias/keyword extraction from parsed text

        Required output shape:
        {
          resumeSkills: string[],
          jdSkills: string[]
        }

Step 7  adaptivePathingService.runAnalysis()
        Stage 1: normalizeSkills()
        - raw strings -> canonical skillIds
        - unknown strings tracked separately

Step 8  computeGap()
        - matched skills
        - weak skills
        - missing skills
        - surplus skills
        - coverage %
        - importance-aware categorization

Step 9  mapGapsToCourses()
        - lookup catalog courses for each missing/weak skill
        - choose deterministic best-fit course
        - collect uncovered gaps if no course exists

Step 10 resolvePrerequisites()
        - recursively expand prerequisite chains
        - conservative skipping only when prerequisite coverage is clearly satisfied

Step 11 topologicalSort()
        - order roadmap so prerequisites always come first
        - preserve direct critical gap coverage before truncation if cap is reached

Step 12 generateReasoningTrace()
        - one deterministic explanation per roadmap step
        - references missing/weak skill, priority, and/or prerequisite relationship

Step 13 optional persistence
        - save analysis result only if session persistence is enabled
        - otherwise return result directly without DB write

Step 14 backend returns structured JSON response
        {
          success: true,
          status: "OK" | "NO_GAP_FOUND",
          data: {
            candidateSkills,
            roleSkills,
            matchedSkills,
            weakSkills,
            missingSkills,
            uncoveredGaps,
            roadmap: [...],
            meta: {
              gapCount,
              coveragePercent,
              roadmapLength,
              totalRoadmapDurationHours,
              isTruncated,
              extractionMode,
              unrecognizedCandidateSkills,
              unrecognizedRoleSkills
            }
          }
        }

Step 15 frontend renders results
        - skills panel
        - gap summary
        - roadmap
        - reasoning trace
        - uncovered gap warning if needed

Step 16 user can reset and run a new analysis
```

---

## 5. Extraction Layer Boundary

### What the extraction layer does
- reads parsed resume text
- reads parsed JD text
- extracts candidate and role skill strings in a strict schema
- does not decide recommendations

### What the extraction layer does not do
- no course recommendation
- no roadmap creation
- no reasoning generation
- no final skill-gap scoring
- no prerequisite decisions

### Primary strategy
Use LLM extraction because it handles messy resume/JD phrasing better than hardcoded parsing.

### Fallback strategy
If the LLM call fails, times out, or returns invalid JSON after retry:
- run deterministic alias/keyword extraction
- continue analysis if the extracted output meets minimum threshold
- return extraction mode in metadata so behavior is transparent

### Canonical output contract
```json
{
  "resumeSkills": ["React", "Node.js", "MongoDB"],
  "jdSkills": ["React", "Docker", "REST APIs"]
}
```

This contract is the only allowed handoff into the deterministic engine.

---

## 6. API Surface

### Core MVP routes

#### `POST /api/analyze`
Primary route for the full end-to-end flow.

**Request**
- multipart form-data
- `resume`: file
- `jobDescription`: file or text
- `mode`: `file` or `text`

**Success response**
```json
{
  "success": true,
  "status": "OK",
  "data": {
    "candidateSkills": [],
    "roleSkills": [],
    "matchedSkills": [],
    "weakSkills": [],
    "missingSkills": [],
    "uncoveredGaps": [],
    "roadmap": [],
    "meta": {
      "gapCount": 0,
      "coveragePercent": 100,
      "roadmapLength": 0,
      "totalRoadmapDurationHours": 0,
      "isTruncated": false,
      "extractionMode": "llm",
      "unrecognizedCandidateSkills": [],
      "unrecognizedRoleSkills": []
    }
  }
}
```

#### `GET /api/health`
Minimal health check for deployment/debugging.

**Success response**
```json
{
  "success": true,
  "status": "healthy"
}
```

### Optional routes
Only add these if the UI or demo actually needs them:
- `GET /api/results/:sessionId`
- `GET /api/catalog/summary`

These are extensions, not core flow requirements.

---

## 7. Error Flow Map

```text
POST /api/analyze
     │
     ├─ Missing resume or JD
     │    → 400 { code: "MISSING_INPUT" }
     │
     ├─ Invalid file type
     │    → 400 { code: "INVALID_FILE_TYPE" }
     │
     ├─ File too large
     │    → 400 { code: "FILE_TOO_LARGE" }
     │
     ├─ Rate limit exceeded
     │    → 429 { code: "RATE_LIMIT_EXCEEDED" }
     │
     ├─ Resume or JD parsing fails
     │    → 422 { code: "FILE_PARSE_ERROR" }
     │
     ├─ LLM extraction fails
     │    → fallback extraction attempted
     │
     ├─ Extraction result still too sparse
     │    → 422 { code: "EXTRACTION_TOO_SPARSE" | "JD_TOO_SPARSE" }
     │
     ├─ No skill gaps found
     │    → 200 { status: "NO_GAP_FOUND", roadmap: [] }
     │
     ├─ Catalog cycle or invalid seed data
     │    → 500 { code: "CATALOG_VALIDATION_ERROR" }
     │
     └─ Successful analysis
          → 200 { status: "OK", roadmap: [...] }
```

### Important consistency rule
- sparse extraction is a failed analysis, not a fake success
- no-gap is a valid success
- uncovered gaps are warnings inside a valid success response

---

## 8. Security & Middleware

| Middleware | Purpose |
|-----------|---------|
| `helmet` | secure HTTP headers |
| `cors` | allow frontend origin |
| `express-rate-limit` | protect `/api/analyze` from abuse |
| `multer` | in-memory upload handling |
| `morgan` | request logging |

### File handling policy
- uploaded files stay in memory only
- no disk persistence for uploads
- no object storage required for MVP

### Validation policy
Use upload validation middleware and deterministic service validation.
Do not add extra validation libraries unless they solve a real active problem.

---

## 9. Data Source Strategy

### Preferred runtime
MongoDB with validated seed data.

### Supported fallback
Validated JSON seed files loaded at startup.

### Why both exist
This keeps the core app strong:
- MongoDB supports growth and cleaner service boundaries
- JSON fallback improves demo resilience and reduces dependency fragility

### Core collections / datasets
- `skills`
- `courses`
- `roleTemplates` (optional helper)
- `analysisResults` (optional persistence)

### Important rule
The app must still be able to analyze and generate a roadmap even if optional session persistence is disabled.

---

## 10. Project Directory Structure

```text
/onboarding-engine
│
├── /frontend
│   ├── /src
│   │   ├── /components
│   │   │   ├── Header.jsx
│   │   │   ├── UploadForm.jsx
│   │   │   ├── ProcessingState.jsx
│   │   │   ├── SkillsPanel.jsx
│   │   │   ├── RoadmapView.jsx
│   │   │   ├── RoadmapCard.jsx
│   │   │   └── ErrorBanner.jsx
│   │   ├── /api
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
│
├── /backend
│   ├── /routes
│   │   └── analyze.js
│   ├── /services
│   │   ├── extractionService.js
│   │   ├── adaptivePathingService.js
│   │   └── catalogService.js
│   ├── /middleware
│   │   └── validateUpload.js
│   ├── /utils
│   │   └── fileParser.js
│   ├── /models
│   │   ├── Skill.js
│   │   ├── Course.js
│   │   ├── RoleTemplate.js
│   │   └── AnalysisResult.js
│   ├── /data
│   │   ├── skills.seed.json
│   │   ├── courses.seed.json
│   │   └── roleTemplates.seed.json
│   ├── /scripts
│   │   ├── seed.js
│   │   └── validateCatalog.js
│   ├── server.js
│   └── package.json
│
├── README.md
└── .env.example
```

### Optional local/dev files
- `docker-compose.yml`
- `Dockerfile.backend`
- `Dockerfile.frontend`

Keep them out of the critical architecture story unless they are actually used.

---

## 11. Environment Variables

### Backend
```bash
PORT=5000
NODE_ENV=development

MONGODB_URI=mongodb://localhost:27017/onboarding-engine
DB_NAME=onboarding-engine
SEED_ON_STARTUP=true
USE_JSON_DATA_FALLBACK=true

LLM_PROVIDER=openai
OPENAI_API_KEY=your-key
OPENAI_MODEL=gpt-4o

GROQ_API_KEY=your-key
GROQ_MODEL=llama3-70b-8192

CORS_ORIGIN=http://localhost:5173
ENABLE_SESSION_PERSISTENCE=false
```

### Frontend
```bash
VITE_API_BASE_URL=http://localhost:5000
```

---

## 12. Startup Sequence

```text
Step 1  Backend starts
        - load env
        - initialize middleware
        - initialize data source strategy

Step 2  Data startup
        - try MongoDB if configured
        - validate seed data
        - if Mongo unavailable and JSON fallback enabled, load JSON seed data
        - fail startup only if neither valid source is available

Step 3  Optional seed
        - if using Mongo and SEED_ON_STARTUP=true
        - validate and seed taxonomy/catalog/templates

Step 4  Mount routes
        - /api/analyze
        - /api/health

Step 5  Frontend starts
        - points to API base URL
        - renders SPA
```

### Important startup rule
Do not make the entire app unavailable just because optional persistence features are off.
Only fail startup if:
- taxonomy cannot be loaded
- course catalog is invalid
- prerequisite graph is invalid

---

## 13. AI Boundary — Hard Line

```text
┌────────────────────────────────────────────────────┐
│               EXTRACTION ZONE                      │
│                                                    │
│  extractionService.js                              │
│  Input: parsed resume text + parsed JD text        │
│  Output: { resumeSkills: string[], jdSkills: [] }  │
│  Mode: LLM first, deterministic fallback allowed   │
│  Constraint: structured extraction only            │
└────────────────────┬───────────────────────────────┘
                     │ validated extraction output
┌────────────────────▼───────────────────────────────┐
│             DETERMINISTIC DECISION ZONE            │
│                                                    │
│  adaptivePathingService.js                         │
│  - normalization                                   │
│  - weighted gap analysis                           │
│  - course mapping                                  │
│  - prerequisite resolution                         │
│  - topological ordering                            │
│  - reasoning trace                                 │
│                                                    │
│  catalogService.js                                 │
│  - read validated taxonomy/catalog data            │
│                                                    │
│  ZERO LLM calls                                    │
│  ZERO free-text generation                         │
│  SAME INPUT = SAME OUTPUT                          │
└────────────────────────────────────────────────────┘
```

If an LLM call appears in roadmap generation or reasoning generation, that is an architecture bug, not a feature.
