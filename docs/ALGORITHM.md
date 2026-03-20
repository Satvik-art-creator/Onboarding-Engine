# Adaptive Pathing Algorithm Specification
## AI-Adaptive Onboarding Engine

- **Version**: 1.2
- **Last Updated**: 2026-03-20
- **File Location**: `/backend/services/adaptivePathingService.js`
- **Type**: Deterministic, explainable, catalog-bound
- **Hard Rule**: No LLM call exists anywhere inside this file. Ever.

---

## 1. Overview

The adaptive pathing system runs in three sequential stages after skill extraction is complete. Each stage has a defined input, a defined output, and a defined failure behavior. The output of each stage is the sole input to the next — nothing else enters the pipeline.

```
LLM / Parser Output (raw skill strings + optional metadata)
        │
        ▼
┌─────────────────────────┐
│  Stage 1: Normalization  │  Raw strings → Canonical skillIds
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│  Stage 2: Gap Analysis   │  Set + role importance + candidate strength
└────────────┬────────────┘
             │
             ▼
┌─────────────────────────┐
│  Stage 3A: Course Map    │  gapSkills → catalog course lookup
├─────────────────────────┤
│  Stage 3B: Prereq Expand │  Recursive prerequisite resolution
├─────────────────────────┤
│  Stage 3C: Sort          │  Topological sort (Kahn's algorithm)
├─────────────────────────┤
│  Stage 3D: Reasoning     │  Template-based reasoning strings
└────────────┬────────────┘
             │
             ▼
     Final Roadmap Output
  (ordered array with traces)
```

---

## 2. Stage 1 — Skill Normalization

### Purpose
Convert raw skill strings from the extraction layer into canonical skillIds that exist in the taxonomy. This is the handoff point between the AI layer and the deterministic layer. After this stage, no raw strings are used — only verified skillIds.

### Function Signature
```javascript
// Pure function — taxonomy is passed in, no DB calls inside
function normalizeSkills(rawSkills, taxonomySkills)
```

### Parameters
- `rawSkills` — `string[]` or structured extraction output — raw skill names from parser/LLM
- `taxonomySkills` — full array of skill documents fetched before calling this function

### Algorithm
```
normalizedSkills = []
unrecognizedSkills = []

for each rawSkill in rawSkills:
  cleaned = rawSkill.trim().toLowerCase()

  match = taxonomySkills.find(skill =>
    skill.aliases.some(alias => alias.toLowerCase() === cleaned)
    OR skill.canonicalName.toLowerCase() === cleaned
    OR skill.skillId.toLowerCase() === cleaned
  )

  if match found:
    add { skillId: match.skillId, canonicalName: match.canonicalName }
    to normalizedSkills (skip if skillId already in list — deduplicate)
  else:
    add rawSkill to unrecognizedSkills
```

### Output
```json
{
  "normalizedSkills": [
    { "skillId": "react", "canonicalName": "React" },
    { "skillId": "nodejs", "canonicalName": "Node.js" },
    { "skillId": "postgresql", "canonicalName": "PostgreSQL" }
  ],
  "unrecognizedSkills": ["REST APIs", "Postgres"]
}
```

### Failure Behavior
| Condition | Behavior |
|-----------|----------|
| Result has 0 normalized skills | Return error code `EXTRACTION_TOO_SPARSE` |
| Result has 1 normalized skill | Proceed with warning — results will be minimal |
| Some skills unrecognized | Log them, add to `meta.unrecognizedSkills`, continue — do not block |

### Unit Tests Required
```
Test 1: "React.js" → skillId "react" (alias match)
Test 2: "python"   → skillId "python" (canonicalName lowercase match)
Test 3: "Unknown Tool 9000" → goes to unrecognizedSkills[]
Test 4: duplicate inputs ["react", "React.js"] → only one entry in output
Test 5: empty input [] → { normalizedSkills: [], unrecognizedSkills: [] }
```

---

## 3. Stage 2 — Skill Gap Analysis

### Purpose
Produce deterministic skill-gap categories from normalized candidate and role skill sets. This stage still avoids free-text reasoning and ML scoring, but it is allowed to use explicit metadata such as:
- role importance (`required` vs `preferred`)
- candidate proficiency (`beginner` / `intermediate` / `advanced`) if available
- target level from role template or JD extraction if available

This keeps the engine deterministic while making the roadmap meaningfully adaptive.

### Function Signature
```javascript
// Pure function — no DB calls, no async
function computeGap(candidateSkills, roleSkills)
```

### Parameters
- `candidateSkills` — array of normalized skill objects, optionally with `level`
- `roleSkills` — array of normalized role skill objects, optionally with `importance` and `targetLevel`

### Deterministic Classification Rules
```
matchedSkills   = []   // candidate has skill and is at/near expected level
weakSkills      = []   // candidate has skill but likely below expected role strength
missingSkills   = []   // role requires skill and candidate does not have it
surplusSkills   = []   // candidate has skill but role does not require it
uncoveredGaps   = []   // later stage uses this if no mapped course exists

importanceWeight:
  required  -> 2
  preferred -> 1

severityWeight:
  missing -> 3
  weak    -> 2
  matched -> 0
```

### Core Logic
```
candidateMap = Map(skillId -> candidateSkill)
roleMap      = Map(skillId -> roleSkill)

for each roleSkill in roleSkills:
  if candidateMap does not contain roleSkill.skillId:
    add roleSkill to missingSkills
  else:
    candidateSkill = candidateMap.get(roleSkill.skillId)

    if both candidate level and target level exist:
      if candidate level < target level:
        add roleSkill to weakSkills
      else:
        add roleSkill to matchedSkills
    else:
      add roleSkill to matchedSkills

for each candidateSkill in candidateSkills:
  if roleMap does not contain candidateSkill.skillId:
    add candidateSkill to surplusSkills

gapSkills = missingSkills + weakSkills
coveragePercent = Math.round((matchedSkills.length / roleSkills.length) * 100)
```

### Output
```json
{
  "matchedSkills": ["react", "nodejs"],
  "weakSkills": ["mongodb"],
  "missingSkills": ["docker", "testing"],
  "surplusSkills": ["php"],
  "gapSkills": ["docker", "testing", "mongodb"],
  "gapCount": 3,
  "coveragePercent": 40
}
```

### Edge Cases
| Condition | Behavior |
|-----------|----------|
| `gapSkills` is empty | Return full structured result with empty roadmap and `status: "NO_GAP_FOUND"` |
| All skills are gaps | Proceed normally |
| `gapSkills.length > 15` | Proceed. Stage 3C may truncate with notice |
| `roleSkills` is empty | Return error `JD_TOO_SPARSE` before running gap analysis |

### Unit Tests Required
```
Test 1: candidate=[react, python], role=[react(required), python(required), docker(required)]
        → matched=[react, python], missing=[docker], weak=[]

Test 2: candidate has mongodb(beginner), role requires mongodb(intermediate)
        → weak=[mongodb]

Test 3: candidate exactly matches role
        → gap=[], coveragePercent=100

Test 4: empty candidate, non-empty role
        → missing=all role skills

Test 5: coveragePercent rounds correctly (3 matched / 7 role = 43%)
```

---

## 4. Stage 3A — Gap-to-Course Mapping

### Purpose
For each skill in the gap set, find the best matching course in the catalog. "Best" is defined by a deterministic selection rule — not by ranking or ML scoring.

### Function Signature
```javascript
// Async — requires catalog lookup
async function mapGapsToCourses(gapSkills, candidateSkills)
```

### Algorithm
```
gapCourseMap = {}   // { skillId: courseId }
uncoveredGaps = []  // skills with no catalog course

for each gapSkill in gapSkills:

  candidates = active courses where skillsCovered contains gapSkill.skillId

  if candidates is empty:
    add gapSkill.skillId to uncoveredGaps
    continue

  if candidates.length === 1:
    gapCourseMap[gapSkill.skillId] = candidates[0].courseId
    continue

  // Safe-default deterministic selection rule:
  // Step 1: prefer course level closest to gap need
  // Step 2: if candidate level is unknown, choose lowest safe level
  // Step 3: if tie, choose shortest durationHours
  // Step 4: if still tie, choose alphabetically first courseId
```

### Selection Guidance
- For a **missing** skill with no candidate evidence, prefer `beginner`
- For a **weak** skill, prefer the closest higher-level course that addresses the same skill
- If metadata is too sparse, fall back to `beginner → intermediate → advanced`

### Output
```json
{
  "gapCourseMap": {
    "docker": "docker-essentials",
    "testing": "jest-testing-basics",
    "mongodb": "mongodb-data-modeling"
  },
  "uncoveredGaps": ["terraform"]
}
```

### Notes
- `uncoveredGaps` are displayed in the UI as a warning — they do not block roadmap generation
- This selection rule is intentionally conservative for MVP reliability

---

## 5. Stage 3B — Prerequisite Expansion

### Purpose
For each selected course, walk its prerequisite chain recursively and add any prerequisites the candidate does not clearly satisfy. This ensures no course appears in the roadmap without its dependencies being satisfied first.

### Function Signature
```javascript
// Async — requires catalog lookup
async function resolvePrerequisites(courseId, candidateSkills, visited = new Set())
```

### Algorithm
```
Function resolvePrerequisites(courseId, candidateSkills, visited):

  if courseId in visited:
    return []

  visited.add(courseId)

  course = get course by courseId

  if course.prerequisites is empty:
    return [courseId]

  result = []

  for each prereqId in course.prerequisites:

    prereqCourse = get course by prereqId

    // Conservative skip rule:
    // skip prereq only if candidate clearly satisfies all prerequisite skills
    candidateClearlyCoversPrereq = prereqCourse.skillsCovered.every(skillId =>
      candidateSkills contains skillId with adequate evidence / acceptable level
    )

    if candidateClearlyCoversPrereq:
      continue

    if prereqId in visited:
      continue

    resolvedPrereqs = await resolvePrerequisites(prereqId, candidateSkills, visited)
    result.push(...resolvedPrereqs)

  result.push(courseId)
  return result
```

### Calling Pattern
```javascript
allCourseIds = new Set()
visited = new Set()

for each [skillId, courseId] in gapCourseMap:
  resolved = await resolvePrerequisites(courseId, candidateSkills, visited)
  resolved.forEach(id => allCourseIds.add(id))
```

### Example Walkthrough
```
Gap skill: express
Selected course: express-api-development
  Prerequisites: [nodejs-fundamentals]

Candidate mentions backend exposure weakly but does not clearly satisfy Node.js fundamentals.

resolvePrerequisites("express-api-development", candidateSkills, visited):
  → prereq: "nodejs-fundamentals"
  → candidate does not clearly cover prerequisite
  → recurse
  → resolvePrerequisites("nodejs-fundamentals", ...):
      → no prerequisites
      → return ["nodejs-fundamentals"]
  → return ["nodejs-fundamentals", "express-api-development"]
```

### Why `visited` matters
If two gap skills share a prerequisite, the `visited` set ensures the shared prerequisite only appears once.

---

## 6. Stage 3C — Deduplication & Topological Sort

### Purpose
Take the full expanded set of course IDs, remove duplicates, and sort them so every prerequisite appears before the course that requires it. Uses Kahn's algorithm (BFS-based topological sort).

### Function Signature
```javascript
// Pure function — all course data passed in, no DB calls
function topologicalSort(courseIds, allCourseDocuments)
```

### Kahn's Algorithm Implementation
```
// Build the graph
inDegree = {}
adjList  = {}

for each courseId in courseIds:
  inDegree[courseId] = 0
  adjList[courseId]  = []

for each course in allCourseDocuments:
  for each prereqId in course.prerequisites:
    if prereqId in courseIds:
      inDegree[course.courseId] += 1
      adjList[prereqId].push(course.courseId)

queue = courseIds.filter(id => inDegree[id] === 0)
        sorted alphabetically

result = []

while queue is not empty:
  current = queue.shift()
  result.push(current)

  for each dependent in adjList[current]:
    inDegree[dependent] -= 1
    if inDegree[dependent] === 0:
      queue.push(dependent)
      queue.sort()

if result.length !== courseIds.length:
  throw new Error("CATALOG_CYCLE_ERROR")
```

### Truncation Rule
Simple slicing is not enough. Truncation must protect direct gap coverage.

```
1. Tag each course as:
   - directGapCourse
   - prerequisiteCourse

2. Keep all highest-priority directGapCourse items first
3. Pull in only the minimum prerequisite chain required to keep ordering valid
4. Fill remaining slots up to max roadmap length (12)
5. Mark isTruncated = true if any valid course was removed
```

### Output
```javascript
{
  orderedCourseIds: [
    "javascript-core",
    "nodejs-fundamentals",
    "express-api-development",
    "docker-essentials"
  ],
  isTruncated: false
}
```

### Unit Tests Required
```
Test 1: Linear chain [C → B → A] sorts to [A, B, C]
Test 2: Two gaps sharing one prereq — prereq appears exactly once
Test 3: No prerequisites — courses sort alphabetically
Test 4: 14-course result truncates while preserving direct gap coverage first
Test 5: Cycle in input throws CATALOG_CYCLE_ERROR
```

---

## 7. Stage 3D — Reasoning Trace Generation

### Purpose
Generate a human-readable explanation for every course in the roadmap. Template-based, deterministic — no LLM involved.

### Function Signature
```javascript
// Pure function
function generateReasoningTrace(orderedCourseIds, allCourseDocuments, gapCourseMap, skillTaxonomy, gapMeta)
```

### Reasoning Templates

**Case 1: Course directly addresses a missing required skill**
```
"{course.title}" is recommended because "{canonicalName}" is required for the role and was not found in the candidate profile.
```

**Case 2: Course addresses a weak skill**
```
"{course.title}" is recommended because "{canonicalName}" appears in the candidate profile, but current evidence suggests reinforcement is needed for the target role.
```

**Case 3: Course is a prerequisite**
```
"{course.title}" is included because it is a prerequisite for "{dependentCourse.title}", which is needed to address "{canonicalName}".
```

**Case 4: Course covers multiple gap skills**
```
"{course.title}" is efficient because it addresses multiple role gaps: {canonicalName1}, {canonicalName2}.
```

**Case 5: High-priority skill**
```
"{course.title}" is placed early because it addresses a high-priority required skill for the target role.
```

**Case 6: Truncation note**
```
Additional lower-priority modules were excluded from the MVP roadmap length cap. Critical skills were preserved first.
```

**Case 7: Uncovered gap note**
```
The role requires "{canonicalName}", but no matching course currently exists in the fixed catalog, so it is surfaced separately instead of being hallucinated.
```

### Output Shape
```json
{
  "order": 1,
  "courseId": "nodejs-fundamentals",
  "title": "Node.js Fundamentals",
  "skillsAddressed": ["nodejs"],
  "isPrerequisiteFor": ["Express API Development"],
  "reasoning": "'Node.js Fundamentals' is included because it is a prerequisite for 'Express API Development', which is needed to address 'Express.js'.",
  "durationHours": 8,
  "level": "beginner",
  "domain": "backend"
}
```

---

## 8. Full Pipeline Orchestrator

This is the single public function exposed by `adaptivePathingService.js`. It calls all stages in sequence.

### Function Signature
```javascript
async function runAnalysis(rawResumeSkills, rawJdSkills)
```

### Important Return Rule
Always return the same high-level shape, including when no gap is found.

### Implementation
```javascript
async function runAnalysis(rawResumeSkills, rawJdSkills) {
  const taxonomy = await catalogService.getTaxonomy()

  const {
    normalizedSkills: candidateSkills,
    unrecognizedSkills: unrecognizedCandidate
  } = normalizeSkills(rawResumeSkills, taxonomy)

  const {
    normalizedSkills: roleSkills,
    unrecognizedSkills: unrecognizedRole
  } = normalizeSkills(rawJdSkills, taxonomy)

  if (candidateSkills.length < 2) throw { code: 'EXTRACTION_TOO_SPARSE' }
  if (roleSkills.length < 2) throw { code: 'JD_TOO_SPARSE' }

  const gapResult = computeGap(candidateSkills, roleSkills)

  if (gapResult.gapSkills.length === 0) {
    return {
      status: "NO_GAP_FOUND",
      candidateSkills,
      roleSkills,
      matchedSkills: gapResult.matchedSkills,
      weakSkills: [],
      missingSkills: [],
      uncoveredGaps: [],
      roadmap: [],
      meta: {
        gapCount: 0,
        coveragePercent: 100,
        roadmapLength: 0,
        totalRoadmapDurationHours: 0,
        isTruncated: false,
        unrecognizedCandidateSkills: unrecognizedCandidate,
        unrecognizedRoleSkills: unrecognizedRole
      }
    }
  }

  // Remaining stages unchanged in structure:
  // 3A map gaps -> courses
  // 3B resolve prerequisites
  // 3C topological sort + protected truncation
  // 3D generate reasoning trace
}
```

---

## 9. Error Codes

| Code | Trigger | User Message |
|------|---------|-------------|
| `EXTRACTION_TOO_SPARSE` | < 2 skills normalized from resume | "We couldn't extract enough skills from your resume. Try a text-based PDF or paste your resume as text." |
| `JD_TOO_SPARSE` | < 2 skills normalized from JD | "We couldn't extract enough required skills from the job description. Try pasting the full JD text." |
| `NO_GAP_FOUND` | no missing or weak skills | "No critical skill gaps detected — the profile already matches the role requirements." |
| `CATALOG_CYCLE_ERROR` | Cycle in prerequisite graph | "Internal catalog error. Contact support." |
| `NO_COURSES_FOUND` | All gap skills have empty catalog coverage | "No courses found for the identified skill gaps. The catalog may need to be expanded." |

---

## 10. Algorithm Guarantees

| Property | Guarantee | Enforced By |
|----------|-----------|------------|
| No hallucinated courses | Every output course exists in catalog | Stage 3A catalog lookup |
| Prerequisites respected | Prereqs precede dependent courses | Stage 3B + Stage 3C |
| Deterministic output | Same normalized inputs → same output | Pure logic, no randomness |
| No infinite loops | No cycle traversal | `visited` + cycle check |
| Conservative prereq skipping | Prereqs skipped only on clear evidence | Stage 3B |
| Explainable recommendations | Every item has deterministic reasoning | Stage 3D |
| Priority-aware adaptation | Important role gaps are surfaced earlier | Stage 2 + Stage 3C |
