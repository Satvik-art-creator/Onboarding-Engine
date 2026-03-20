# Backend Structure & API Specification
## AI-Adaptive Onboarding Engine

- **Version**: 1.1
- **Last Updated**: 2026-03-20
- **Runtime**: Node.js 20 LTS
- **Framework**: Express 4.x
- **Base URL**: `/api`
- **Core Principle**: Keep the API contract clean, deterministic, and aligned with the algorithm + architecture docs.

---

## 1. Global API Conventions

### Response Envelope
Every response uses one consistent envelope.

**Success**
```json
{
  "success": true,
  "status": "OK",
  "data": {},
  "error": null,
  "warnings": []
}
```

**Failure**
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

### Important consistency rules
- `NO_GAP_FOUND` is a valid success, not an error
- sparse extraction is a failed analysis, not a fake success
- uncovered gaps belong in `warnings` or `data.uncoveredGaps`, not in `error`
- no route returns raw strings or raw arrays
- frontend can depend on this envelope everywhere

---

## 2. HTTP Status Code Policy

| Code | When Used |
|------|-----------|
| 200 | Successful request, including `NO_GAP_FOUND` |
| 400 | Missing or invalid request input |
| 404 | Requested resource not found |
| 422 | Request was valid but processing could not complete |
| 429 | Rate limit exceeded |
| 500 | Internal deterministic system failure |
| 503 | External extraction provider unavailable and fallback also failed |

### Why this matters
The old version mixed soft failures and real failures too loosely. That creates frontend ambiguity and weakens your API contract. This version keeps the boundary cleaner.

---

## 3. Error Code Reference

| Code | HTTP | Trigger |
|------|------|---------|
| `MISSING_INPUT` | 400 | Resume or JD field missing |
| `INVALID_FILE_TYPE` | 400 | Uploaded file is not PDF or TXT |
| `FILE_TOO_LARGE` | 400 | File exceeds 5MB |
| `INVALID_MODE` | 400 | Request mode is not supported |
| `FILE_PARSE_ERROR` | 422 | Text extraction failed or produced unusable content |
| `EXTRACTION_FAILED` | 422 | Extraction output invalid after retry/fallback |
| `EXTRACTION_TOO_SPARSE` | 422 | Resume extraction produced too few normalized skills |
| `JD_TOO_SPARSE` | 422 | JD extraction produced too few normalized skills |
| `NO_GAP_FOUND` | 200 | Candidate already covers role-critical skills |
| `SESSION_NOT_FOUND` | 404 | Optional persisted result not found |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many analyze requests from same IP |
| `CATALOG_VALIDATION_ERROR` | 500 | Invalid taxonomy/catalog/prerequisite graph |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
| `LLM_UNAVAILABLE` | 503 | Provider unavailable and fallback could not recover |

---

## 4. Route Surface

### Core routes
- `POST /api/analyze`
- `GET /api/health`

### Optional routes
Only add these if the UI actually needs them:
- `GET /api/results/:sessionId`
- `GET /api/catalog/summary`

Do not expose debug-heavy catalog routes as part of the core app story unless they serve a real purpose.

---

## 5. Middleware Execution Order

Requests pass through this chain in this order:

```text
1. morgan
2. helmet
3. cors
4. express.json            (non-multipart routes)
5. multer                  (analyze route only)
6. validateUpload
7. rateLimiter             (analyze route only)
8. route handler
9. errorHandler
```

### Why this order
- uploads must be parsed before custom validation can inspect them
- rate limiting should happen before expensive processing
- global error formatting must happen last

---

## 6. `POST /api/analyze`

### Purpose
Core route for end-to-end analysis:
- ingest input
- parse text
- run extraction
- run deterministic pathing engine
- optionally persist result
- return a roadmap response

### Content-Type
`multipart/form-data`

### Accepted request modes

| Field | Type | Required | Rules |
|------|------|----------|-------|
| `resume` | File | yes in file mode | PDF or TXT, max 5MB |
| `jobDescription` | File | yes in file mode | PDF or TXT, max 5MB |
| `resume` | String | yes in text mode | minimum length threshold |
| `jobDescription` | String | yes in text mode | minimum length threshold |
| `mode` | String | no | `file` or `text`, default `file` |

### Request examples

**File mode**
```text
resume: <file>
jobDescription: <file>
mode: file
```

**Text mode**
```text
resume: "full pasted resume text..."
jobDescription: "full pasted jd text..."
mode: text
```

---

## 7. Upload Validation

### Multer configuration
```javascript
const multer = require('multer')

const storage = multer.memoryStorage()

const allowedMimeTypes = ['application/pdf', 'text/plain']

const fileFilter = (req, file, cb) => {
  if (allowedMimeTypes.includes(file.mimetype)) {
    return cb(null, true)
  }

  return cb({
    code: 'INVALID_FILE_TYPE',
    message: 'Only PDF and TXT files are accepted.'
  }, false)
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
})
```

### `validateUpload.js`
```javascript
module.exports = function validateUpload(req, res, next) {
  const mode = req.body.mode || 'file'

  if (!['file', 'text'].includes(mode)) {
    return next({
      code: 'INVALID_MODE',
      message: 'Mode must be either file or text.'
    })
  }

  if (mode === 'file') {
    if (!req.files?.resume?.[0] || !req.files?.jobDescription?.[0]) {
      return next({
        code: 'MISSING_INPUT',
        message: 'Both resume and job description are required.'
      })
    }
  }

  if (mode === 'text') {
    if (!req.body.resume?.trim() || !req.body.jobDescription?.trim()) {
      return next({
        code: 'MISSING_INPUT',
        message: 'Both resume text and job description text are required.'
      })
    }
  }

  next()
}
```

### Important validation rule
Keep this middleware focused on request validity only.
Do not put business logic here.

---

## 8. Analyze Route Handler

```javascript
router.post(
  '/analyze',
  upload.fields([
    { name: 'resume', maxCount: 1 },
    { name: 'jobDescription', maxCount: 1 }
  ]),
  validateUpload,
  rateLimiter,
  async (req, res, next) => {
    try {
      const mode = req.body.mode || 'file'

      let resumeText = ''
      let jdText = ''

      if (mode === 'file') {
        resumeText = await fileParser.extractText(
          req.files.resume[0].buffer,
          req.files.resume[0].mimetype
        )

        jdText = await fileParser.extractText(
          req.files.jobDescription[0].buffer,
          req.files.jobDescription[0].mimetype
        )
      } else {
        resumeText = req.body.resume.trim()
        jdText = req.body.jobDescription.trim()
      }

      const extractionResult = await extractionService.extractSkills(resumeText, jdText)

      const analysisResult = await adaptivePathingService.runAnalysis(
        extractionResult.resumeSkills,
        extractionResult.jdSkills
      )

      let sessionId = null

      if (process.env.ENABLE_SESSION_PERSISTENCE === 'true') {
        sessionId = await catalogService.saveSession(analysisResult)
      }

      return res.status(200).json({
        success: true,
        status: analysisResult.status || 'OK',
        data: {
          ...(sessionId ? { sessionId } : {}),
          ...analysisResult
        },
        error: null,
        warnings: analysisResult.warnings || []
      })
    } catch (err) {
      next(err)
    }
  }
)
```

### Why this version is better
- session persistence is optional, not hardwired into success flow
- extraction layer can fail over internally without route bloat
- response shape aligns with system architecture and algorithm docs
- no fake `200` on sparse extraction

---

## 9. Success Response Examples

### Standard success
```json
{
  "success": true,
  "status": "OK",
  "data": {
    "candidateSkills": [
      { "skillId": "react", "canonicalName": "React" },
      { "skillId": "nodejs", "canonicalName": "Node.js" }
    ],
    "roleSkills": [
      { "skillId": "react", "canonicalName": "React" },
      { "skillId": "nodejs", "canonicalName": "Node.js" },
      { "skillId": "docker", "canonicalName": "Docker" }
    ],
    "matchedSkills": [
      { "skillId": "react", "canonicalName": "React" },
      { "skillId": "nodejs", "canonicalName": "Node.js" }
    ],
    "weakSkills": [],
    "missingSkills": [
      { "skillId": "docker", "canonicalName": "Docker" }
    ],
    "uncoveredGaps": [],
    "roadmap": [
      {
        "order": 1,
        "courseId": "docker-essentials",
        "title": "Docker Essentials",
        "skillsAddressed": ["docker"],
        "reasoning": "'Docker Essentials' is recommended because 'Docker' is required for the role and is missing from the candidate profile.",
        "durationHours": 8,
        "level": "beginner",
        "domain": "workflow"
      }
    ],
    "meta": {
      "gapCount": 1,
      "coveragePercent": 67,
      "roadmapLength": 1,
      "totalRoadmapDurationHours": 8,
      "isTruncated": false,
      "extractionMode": "llm",
      "unrecognizedCandidateSkills": [],
      "unrecognizedRoleSkills": []
    }
  },
  "error": null,
  "warnings": []
}
```

### No-gap success
```json
{
  "success": true,
  "status": "NO_GAP_FOUND",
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
  },
  "error": null,
  "warnings": []
}
```

---

## 10. Error Response Examples

### Missing input
```json
{
  "success": false,
  "status": "ERROR",
  "data": null,
  "error": {
    "code": "MISSING_INPUT",
    "message": "Both resume and job description are required."
  },
  "warnings": []
}
```

### File parse failure
```json
{
  "success": false,
  "status": "ERROR",
  "data": null,
  "error": {
    "code": "FILE_PARSE_ERROR",
    "message": "Could not extract usable text from the uploaded file."
  },
  "warnings": []
}
```

### Sparse extraction
```json
{
  "success": false,
  "status": "ERROR",
  "data": null,
  "error": {
    "code": "EXTRACTION_TOO_SPARSE",
    "message": "We could not extract enough reliable skills from the resume."
  },
  "warnings": []
}
```

### Provider unavailable
```json
{
  "success": false,
  "status": "ERROR",
  "data": null,
  "error": {
    "code": "LLM_UNAVAILABLE",
    "message": "The extraction provider is unavailable and fallback extraction could not recover."
  },
  "warnings": []
}
```

---

## 11. `GET /api/health`

### Purpose
Minimal deployment/debug health check.

### Response
```json
{
  "success": true,
  "status": "healthy",
  "data": {
    "api": "up",
    "catalog": "ready",
    "persistence": "disabled",
    "timestamp": "2026-03-20T10:00:00Z"
  },
  "error": null,
  "warnings": []
}
```

### Important rule
Do not overengineer health checks.
This route exists to prove the service is alive, not to become a monitoring platform.

---

## 12. Optional Route: `GET /api/results/:sessionId`

Implement only if session persistence is enabled and the UI uses it.

### Success
```json
{
  "success": true,
  "status": "OK",
  "data": {
    "sessionId": "uuid-value",
    "result": {}
  },
  "error": null,
  "warnings": []
}
```

### Not found
```json
{
  "success": false,
  "status": "ERROR",
  "data": null,
  "error": {
    "code": "SESSION_NOT_FOUND",
    "message": "This analysis result does not exist or has expired."
  },
  "warnings": []
}
```

---

## 13. Service Layer Contracts

### `extractionService.js`
```javascript
async function extractSkills(resumeText, jdText)
```

**Responsibilities**
- call LLM provider using strict structured extraction prompt
- validate provider output
- retry once on invalid JSON / transient failure
- run deterministic fallback extraction if needed
- return:
```javascript
{
  resumeSkills: string[],
  jdSkills: string[],
  extractionMode: 'llm' | 'fallback'
}
```

### `adaptivePathingService.js`
```javascript
async function runAnalysis(rawResumeSkills, rawJdSkills)
```

**Responsibilities**
- normalization
- weighted gap analysis
- course mapping
- prerequisite expansion
- topological ordering
- reasoning trace generation

**Returns**
```javascript
{
  status: 'OK' | 'NO_GAP_FOUND',
  candidateSkills: [],
  roleSkills: [],
  matchedSkills: [],
  weakSkills: [],
  missingSkills: [],
  uncoveredGaps: [],
  roadmap: [],
  meta: {}
}
```

### `catalogService.js`
```javascript
async function getTaxonomy()
async function findCoursesBySkill(skillId)
async function getCourseById(courseId)
async function getCoursesByIds(courseIds)
async function saveSession(result)
async function getSession(sessionId)
```

### `fileParser.js`
```javascript
async function extractText(buffer, mimetype)
```

---

## 14. Rate Limiter

```javascript
const rateLimit = require('express-rate-limit')

module.exports = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return res.status(429).json({
      success: false,
      status: 'ERROR',
      data: null,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait before trying again.'
      },
      warnings: []
    })
  }
})
```

---

## 15. Global Error Handler

```javascript
app.use((err, req, res, next) => {
  console.error(err)

  const statusMap = {
    MISSING_INPUT: 400,
    INVALID_FILE_TYPE: 400,
    FILE_TOO_LARGE: 400,
    INVALID_MODE: 400,
    FILE_PARSE_ERROR: 422,
    EXTRACTION_FAILED: 422,
    EXTRACTION_TOO_SPARSE: 422,
    JD_TOO_SPARSE: 422,
    SESSION_NOT_FOUND: 404,
    RATE_LIMIT_EXCEEDED: 429,
    CATALOG_VALIDATION_ERROR: 500,
    LLM_UNAVAILABLE: 503
  }

  const status = statusMap[err.code] || 500

  res.status(status).json({
    success: false,
    status: 'ERROR',
    data: null,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'An unexpected error occurred.'
    },
    warnings: []
  })
})
```

---

## 16. `server.js` Structure

```javascript
require('dotenv').config()

const express = require('express')
const helmet = require('helmet')
const cors = require('cors')
const morgan = require('morgan')

const analyzeRouter = require('./routes/analyze')
const { initializeDataSource } = require('./services/catalogService')

const app = express()

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
app.use(helmet())
app.use(cors({ origin: process.env.CORS_ORIGIN, methods: ['GET', 'POST'] }))
app.use(express.json())

app.use('/api', analyzeRouter)

app.use((err, req, res, next) => {
  // global error handler
})

initializeDataSource()
  .then(() => {
    app.listen(process.env.PORT, () => {
      console.log(`Server running on port ${process.env.PORT}`)
    })
  })
  .catch((err) => {
    console.error('Startup failed:', err)
    process.exit(1)
  })
```

### Why this is better than Mongo-only startup
The backend stays aligned with the architecture doc:
- Mongo preferred
- validated JSON fallback supported
- app fails only if core catalog data cannot be loaded

---

## 17. Dependency Guidance

### Keep
- `express`
- `multer`
- `express-rate-limit`
- `cors`
- `helmet`
- `morgan`
- `pdf-parse`
- `dotenv`
- provider SDKs
- `uuid` if session persistence is enabled

### Drop unless actually needed
- `express-validator`

It is extra plumbing unless you have real complex request schemas beyond the upload flow.

---

## 18. Final Build Rule

Route files should stay thin.
They should do only:
1. parse request
2. call service layer
3. format response

If business logic starts living inside routes, your backend structure is already slipping.
