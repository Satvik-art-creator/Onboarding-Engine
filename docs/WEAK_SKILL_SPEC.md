# Weak Skill Detection Spec
## AI-Adaptive Onboarding Engine — Proficiency Level Feature

- **Feature**: Extract proficiency levels from resume context
- **Closes**: Briefing requirement — "Extraction of skills AND experience levels"
- **Fixes**: "0 weak" always showing in SkillsPanel
- **Files touched**: extractionService.js, adaptivePathingService.js, SkillsPanel.jsx
- **Files NOT touched**: catalogService.js, routes/analyze.js, RoadmapView.jsx, RoadmapCard.jsx

---

## The Core Idea

The LLM already reads the full resume text. Instead of returning a flat
array of skill name strings, it now returns an array of objects — each
with a skill name AND a proficiency level it inferred from context.

Proficiency levels: "strong" | "weak"

Rules the LLM uses to decide:
  strong → skill used professionally, listed without qualification,
           mentioned with years of experience, or described as expert/proficient
  weak   → skill prefixed with "familiar with", "basic", "some experience",
           "exposure to", "learning", "introductory", "beginner", "working knowledge of"

---

## FILE 1: backend/services/extractionService.js
## CHANGE: Update system prompt + update response validation

### Updated SYSTEM_PROMPT (replace entirely)

```
You are a skill extraction engine. Your job is to extract skills and
proficiency levels from resume and job description text.

Given a resume and a job description, return a JSON object with
exactly this structure:

{
  "resumeSkills": [
    { "name": "Python", "proficiency": "strong" },
    { "name": "Docker", "proficiency": "weak" }
  ],
  "jdSkills": [
    { "name": "Python", "proficiency": "required" },
    { "name": "Docker", "proficiency": "required" }
  ]
}

Rules for resumeSkills proficiency:
- "strong": skill is used professionally, listed without qualification,
  mentioned with years of experience, or described with words like
  proficient / expert / experienced / advanced
- "weak": skill is prefixed or described with words like:
  "familiar with", "basic", "some experience with", "exposure to",
  "learning", "beginner", "working knowledge of", "introductory",
  "dabbled in", "currently studying"
- When in doubt, default to "strong"

Rules for jdSkills:
- Always use "required" for all jdSkills — do not infer levels from JD

General rules:
- Extract only skills, tools, technologies, frameworks, methodologies
- Include soft skills only if explicitly named (Agile, Scrum, etc.)
- Do NOT infer skills not written — extract only what is stated
- Do NOT add explanation, commentary, or markdown
- Return ONLY the JSON object. No preamble. No conclusion.
- Keep skill names concise — 1 to 4 words maximum
```

### Updated validateResponse function (replace existing)

```javascript
function validateResponse(parsed) {
  if (!parsed) return false
  if (!Array.isArray(parsed.resumeSkills)) return false
  if (!Array.isArray(parsed.jdSkills)) return false

  // resumeSkills must be array of { name, proficiency }
  const validProficiencies = new Set(['strong', 'weak'])
  for (const s of parsed.resumeSkills) {
    if (typeof s !== 'object') return false
    if (typeof s.name !== 'string') return false
    if (!validProficiencies.has(s.proficiency)) return false
  }

  // jdSkills must be array of { name, proficiency: 'required' }
  for (const s of parsed.jdSkills) {
    if (typeof s !== 'object') return false
    if (typeof s.name !== 'string') return false
  }

  return true
}
```

### Updated extractSkills return value (replace existing return)

```javascript
// extractSkills() now returns objects not strings
return {
  resumeSkills: parsed.resumeSkills,  // [{ name, proficiency }]
  jdSkills:     parsed.jdSkills       // [{ name, proficiency }]
}
```

---

## FILE 2: backend/services/adaptivePathingService.js
## CHANGE: normalizeSkills + computeGap + runAnalysis

### Updated normalizeSkills() — accepts objects now

```javascript
// BEFORE: normalizeSkills(rawSkills, taxonomySkills)
// rawSkills was string[]
//
// AFTER: rawSkills is { name: string, proficiency: string }[]
// for jdSkills, proficiency will be 'required' — treat as 'strong'

function normalizeSkills(rawSkills, taxonomySkills) {
  const normalizedSkills   = []
  const unrecognizedSkills = []

  for (const raw of rawSkills) {
    // Handle both old string format and new object format
    const skillName   = typeof raw === 'string' ? raw : raw.name
    const proficiency = typeof raw === 'string' ? 'strong' : raw.proficiency

    const cleaned = skillName.trim().toLowerCase()

    const match = taxonomySkills.find(skill =>
      skill.aliases.some(alias => alias.toLowerCase() === cleaned) ||
      skill.canonicalName.toLowerCase() === cleaned ||
      skill.skillId.toLowerCase() === cleaned
    )

    if (match) {
      // Deduplicate — if already in list, keep the stronger proficiency
      const existing = normalizedSkills.find(s => s.skillId === match.skillId)
      if (existing) {
        if (proficiency === 'strong') existing.proficiency = 'strong'
      } else {
        normalizedSkills.push({
          skillId:       match.skillId,
          canonicalName: match.canonicalName,
          proficiency:   proficiency === 'required' ? 'strong' : proficiency
        })
      }
    } else {
      unrecognizedSkills.push(skillName)
    }
  }

  return { normalizedSkills, unrecognizedSkills }
}
```

### Updated computeGap() — uses proficiency now

```javascript
// BEFORE: computeGap(candidateSkillIds, roleSkillIds)
// AFTER:  computeGap(candidateSkills, roleSkillIds)
// candidateSkills is now [{ skillId, canonicalName, proficiency }]

function computeGap(candidateSkills, roleSkillIds) {
  const roleSet = new Set(roleSkillIds)

  const confirmedSkills = []  // strong match — candidate has it confidently
  const weakSkills      = []  // weak match — candidate has it but needs refresher
  const gapSkills       = []  // missing — candidate doesn't have it at all
  const surplusSkills   = []  // candidate has it, role doesn't need it

  // Build a map of candidateSkillId → proficiency for fast lookup
  const candidateMap = new Map()
  for (const s of candidateSkills) {
    candidateMap.set(s.skillId, s)
  }

  for (const skillId of roleSet) {
    if (candidateMap.has(skillId)) {
      const skill = candidateMap.get(skillId)
      if (skill.proficiency === 'weak') {
        weakSkills.push({ skillId, canonicalName: skill.canonicalName })
      } else {
        confirmedSkills.push({ skillId, canonicalName: skill.canonicalName })
      }
    } else {
      gapSkills.push({ skillId })
    }
  }

  for (const skill of candidateSkills) {
    if (!roleSet.has(skill.skillId)) {
      surplusSkills.push({ skillId: skill.skillId, canonicalName: skill.canonicalName })
    }
  }

  // Coverage: confirmed + weak both count toward coverage
  // (candidate has the skill — just needs reinforcement for weak ones)
  const coveragePercent = Math.round(
    ((confirmedSkills.length + weakSkills.length) / roleSet.size) * 100
  )

  return {
    confirmedSkills,
    weakSkills,       // NEW
    gapSkills,
    surplusSkills,
    gapCount:         gapSkills.length,
    weakCount:        weakSkills.length,  // NEW
    coveragePercent
  }
}
```

### Updated runAnalysis() — 3 changes inside

```javascript
async function runAnalysis(rawResumeSkills, rawJdSkills) {

  const taxonomy        = await catalogService.getTaxonomy()
  const allActiveCourses    = await catalogService.getAllActiveCourses()
  const fullCurriculumHours = allActiveCourses.reduce((sum, c) => sum + c.durationHours, 0)

  // Stage 1: Normalization — now handles { name, proficiency } objects
  const {
    normalizedSkills: candidateSkills,
    unrecognizedSkills: unrecognizedCandidate
  } = normalizeSkills(rawResumeSkills, taxonomy)   // rawResumeSkills is now object[]

  const {
    normalizedSkills: roleSkills,
    unrecognizedSkills: unrecognizedRole
  } = normalizeSkills(rawJdSkills, taxonomy)

  if (candidateSkills.length < 2) throw { code: 'EXTRACTION_TOO_SPARSE' }
  if (roleSkills.length < 2)      throw { code: 'JD_TOO_SPARSE' }

  const candidateSkillIds = candidateSkills.map(s => s.skillId)
  const roleSkillIds      = roleSkills.map(s => s.skillId)

  // Stage 2: Gap analysis — now returns weakSkills too
  // CHANGE: pass full candidateSkills objects, not just IDs
  const gapResult = computeGap(candidateSkills, roleSkillIds)

  // Weak skills also go into the roadmap — they need refresher courses
  // Combine gap + weak for course lookup
  const skillsNeedingCourses = [
    ...gapResult.gapSkills.map(s => s.skillId),
    ...gapResult.weakSkills.map(s => s.skillId)
  ]

  // NO_GAP_FOUND only if BOTH gap and weak are empty
  if (skillsNeedingCourses.length === 0) {
    const redundancyReduction = roleSkillIds.length > 0
      ? Math.round((gapResult.confirmedSkills.length / roleSkillIds.length) * 100)
      : 100

    return {
      candidateSkills,
      roleSkills,
      confirmedSkills: gapResult.confirmedSkills,
      weakSkills:      gapResult.weakSkills,
      gapSkills:       [],
      uncoveredGaps:   [],
      roadmap:         [],
      meta: {
        gapCount:                    0,
        weakCount:                   gapResult.weakCount,
        coveragePercent:             100,
        roadmapLength:               0,
        totalRoadmapDurationHours:   0,
        fullCurriculumHours,
        hoursSaved:                  fullCurriculumHours,
        redundancyReduction,
        isTruncated:                 false,
        unrecognizedCandidateSkills: unrecognizedCandidate,
        unrecognizedRoleSkills:      unrecognizedRole
      }
    }
  }

  // Stage 3A: Map ALL skills needing courses (gap + weak)
  const { gapCourseMap, uncoveredGaps } = await mapGapsToCourses(
    skillsNeedingCourses,
    candidateSkillIds
  )

  // Stage 3B, 3C, 3D: unchanged — prerequisites, topo sort, reasoning
  const visited    = new Set()
  const allCourseIds = new Set()

  for (const [skillId, courseId] of Object.entries(gapCourseMap)) {
    const resolved = await resolvePrerequisites(courseId, candidateSkillIds, visited)
    resolved.forEach(id => allCourseIds.add(id))
  }

  const courseIdArray = Array.from(allCourseIds)
  const allCourseDocs = await catalogService.getCoursesByIds(courseIdArray)

  const { orderedCourseIds, isTruncated } = topologicalSort(courseIdArray, allCourseDocs)

  const roadmap = generateReasoningTrace(
    orderedCourseIds,
    allCourseDocs,
    gapCourseMap,
    taxonomy,
    gapResult.weakSkills.map(s => s.skillId)  // pass weak skillIds for trace context
  )

  const roadmapHours = roadmap.reduce((sum, c) => sum + c.durationHours, 0)
  const hoursSaved   = fullCurriculumHours - roadmapHours
  const redundancyReduction = roleSkillIds.length > 0
    ? Math.round(
        (gapResult.confirmedSkills.length / roleSkillIds.length) * 100
      )
    : 0

  return {
    candidateSkills,
    roleSkills,
    confirmedSkills: gapResult.confirmedSkills,
    weakSkills:      gapResult.weakSkills,       // NEW in response
    gapSkills:       gapResult.gapSkills,
    uncoveredGaps,
    roadmap,
    meta: {
      gapCount:                    gapResult.gapCount,
      weakCount:                   gapResult.weakCount,   // NEW
      coveragePercent:             gapResult.coveragePercent,
      roadmapLength:               roadmap.length,
      totalRoadmapDurationHours:   roadmapHours,
      fullCurriculumHours,
      hoursSaved,
      redundancyReduction,
      isTruncated,
      unrecognizedCandidateSkills: unrecognizedCandidate,
      unrecognizedRoleSkills:      unrecognizedRole
    }
  }
}
```

### Updated generateReasoningTrace() — add weak skill context

```javascript
// Add weakSkillIds as a 5th parameter
function generateReasoningTrace(
  orderedCourseIds,
  allCourseDocuments,
  gapCourseMap,
  skillTaxonomy,
  weakSkillIds = []    // NEW optional param
) {
  const weakSet = new Set(weakSkillIds)

  // Inside the per-course loop, update Case 1 template:

  // Case 1a: Course addresses a MISSING gap skill (existing)
  // "'Docker Essentials' is recommended because 'Docker' is required
  //  by the role and was not found in your resume."

  // Case 1b: Course addresses a WEAK skill (NEW)
  // "'Docker Essentials' is recommended because 'Docker' is required
  //  by the role and your resume suggests only basic familiarity —
  //  a refresher will ensure role-level proficiency."

  // Implementation: in Case 1, check if skillId is in weakSet
  // and use the appropriate template string
}
```

---

## FILE 3: frontend/src/components/SkillsPanel.jsx
## CHANGE: Use weakSkills from response, update stats row, update skill tags

### Updated props destructuring

```javascript
// SkillsPanel receives the full data object
// Now destructure weakSkills from it:
const {
  candidateSkills,
  roleSkills,
  confirmedSkills,
  weakSkills = [],    // NEW — default empty array for safety
  gapSkills,
  meta
} = data
```

### Updated stats row (replace existing)

```jsx
{/* BEFORE: showed "X matched  0 weak  X missing" always */}
{/* AFTER:  all three numbers now reflect actual data     */}

<div className="flex items-center gap-4 text-sm flex-wrap">
  <span className="flex items-center gap-1.5 text-emerald-700">
    <CheckCircle className="w-4 h-4" />
    {confirmedSkills.length} matched
  </span>

  {weakSkills.length > 0 && (
    <span className="flex items-center gap-1.5 text-orange-600">
      <AlertTriangle className="w-4 h-4" />
      {weakSkills.length} weak
    </span>
  )}

  <span className="flex items-center gap-1.5 text-amber-700">
    <AlertTriangle className="w-4 h-4" />
    {gapSkills.length} missing
  </span>
</div>
```

### Updated role skills tag rendering (replace existing map)

```jsx
{/* Role Requirements column — 3 tag types now */}
{roleSkills.map(skill => {
  const isConfirmed = confirmedSkills.some(s => s.skillId === skill.skillId)
  const isWeak      = weakSkills.some(s => s.skillId === skill.skillId)
  const isGap       = gapSkills.some(s => s.skillId === skill.skillId)

  let tagClass = ''
  let icon     = null

  if (isConfirmed) {
    tagClass = 'bg-emerald-50 border-emerald-300 text-emerald-800'
    icon     = <CheckCircle className="w-3 h-3" />
  } else if (isWeak) {
    tagClass = 'bg-orange-50 border-orange-300 text-orange-800'
    icon     = <AlertTriangle className="w-3 h-3" />
  } else if (isGap) {
    tagClass = 'bg-amber-50 border-amber-300 text-amber-800'
    icon     = <AlertTriangle className="w-3 h-3" />
  }

  return (
    <span
      key={skill.skillId}
      className={`px-2.5 py-0.5 rounded-full text-sm font-medium
                  inline-flex items-center gap-1 border ${tagClass}`}
    >
      {icon}
      {skill.canonicalName}
    </span>
  )
})}
```

### Updated candidate skills tag rendering

```jsx
{/* Your Skills column — show weak skills with orange tag */}
{candidateSkills.map(skill => {
  const isConfirmedRole = confirmedSkills.some(s => s.skillId === skill.skillId)
  const isWeak          = weakSkills.some(s => s.skillId === skill.skillId)

  let tagClass = ''
  let icon     = null

  if (isWeak) {
    // Show as orange in candidate column too — needs refresher
    tagClass = 'bg-orange-50 border-orange-300 text-orange-700'
    icon     = <AlertTriangle className="w-3 h-3" />
  } else if (isConfirmedRole) {
    tagClass = 'bg-emerald-50 border-emerald-300 text-emerald-800'
    icon     = <CheckCircle className="w-3 h-3" />
  } else {
    // surplus — has it but role doesn't need it
    tagClass = 'bg-neutral-100 border-neutral-300 text-neutral-500'
  }

  return (
    <span
      key={skill.skillId}
      className={`px-2.5 py-0.5 rounded-full text-sm font-medium
                  inline-flex items-center gap-1 border ${tagClass}`}
    >
      {icon}
      {skill.canonicalName}
    </span>
  )
})}
```

### Updated no-gap check (important — accounts for weak skills)

```javascript
// BEFORE: if (data.gapSkills.length === 0) → show role-ready
// AFTER:  only show role-ready if BOTH gap and weak are empty

if (data.gapSkills.length === 0 && (!data.weakSkills || data.weakSkills.length === 0)) {
  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-8 text-center">
      <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
      <h3 className="text-xl font-semibold text-emerald-800 mb-1">
        You're role-ready!
      </h3>
      <p className="text-emerald-700 text-sm">
        No skill gaps detected between your profile and this role's requirements.
      </p>
    </div>
  )
}

// If only weak skills exist (no hard gaps), show a different message:
if (data.gapSkills.length === 0 && data.weakSkills?.length > 0) {
  // Don't show role-ready — show roadmap with refresher courses
  // Fall through to normal render
}
```

---

## UPDATED API RESPONSE SHAPE

```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "candidateSkills": [
      { "skillId": "react",  "canonicalName": "React",  "proficiency": "strong" },
      { "skillId": "docker", "canonicalName": "Docker", "proficiency": "weak"   }
    ],
    "roleSkills":      [...],
    "confirmedSkills": [...],
    "weakSkills": [
      { "skillId": "docker", "canonicalName": "Docker" }
    ],
    "gapSkills": [...],
    "uncoveredGaps":   [...],
    "roadmap":         [...],
    "meta": {
      "gapCount":                  3,
      "weakCount":                 1,
      "coveragePercent":           60,
      "roadmapLength":             5,
      "totalRoadmapDurationHours": 45,
      "fullCurriculumHours":       535,
      "hoursSaved":                490,
      "redundancyReduction":       50,
      "isTruncated":               false,
      "unrecognizedCandidateSkills": [],
      "unrecognizedRoleSkills":      []
    }
  }
}
```

---

## UPDATED TEST SCENARIO — Weak Skill Detection

Add this resume to Scenario 2 testing to verify weak detection works:

### Resume with deliberate weak signals:
```
Alex Rivera — Developer

Experience:
- 3 years professional React development
- Proficient in JavaScript and TypeScript
- Familiar with Docker (basic containerization only)
- Some experience with PostgreSQL
- Git version control daily use
- Working knowledge of Linux command line

Skills: React, JavaScript, TypeScript, Git
```

### Expected:
```
Strong skills: React, JavaScript, TypeScript, Git
Weak skills:   Docker, PostgreSQL, Linux
Gap skills:    (whatever else the JD requires)

Stats row shows:
  ✓ 4 matched   ⚠ 3 weak   ⚠ X missing

Weak skills show ORANGE tags (not green, not amber)
Roadmap includes refresher courses for Docker, PostgreSQL, Linux
Reasoning trace for weak skills says:
  "...your resume suggests only basic familiarity —
   a refresher will ensure role-level proficiency."
```

---
```
