/**
 * adaptivePathingService.js
 *
 * Deterministic adaptive pathing engine.
 * Hard rule: No LLM call exists anywhere inside this file. Ever.
 *
 * Stages:
 *   1. normalizeSkills      — raw strings → canonical skillIds
 *   2. computeGap           — candidate vs role → matched/weak/missing
 *   3A. mapGapsToCourses    — gap skills → catalog courses
 *   3B. resolvePrerequisites — recursive prerequisite expansion
 *   3C. topologicalSort     — Kahn's algorithm, deterministic
 *   3D. generateReasoningTrace — template-based reasoning per item
 *   runAnalysis             — orchestrator
 */

const catalogService = require('./catalogService')

// ---------------------------------------------------------------------------
// Level ordinal for comparison
// ---------------------------------------------------------------------------

const LEVEL_ORDINAL = {
  'foundational': 0,
  'beginner': 0,
  'intermediate': 1,
  'advanced': 2
}

function levelToOrdinal(level) {
  if (!level) return -1
  return LEVEL_ORDINAL[level.toLowerCase()] ?? -1
}

// ---------------------------------------------------------------------------
// Stage 1 — Skill Normalization
// ---------------------------------------------------------------------------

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
          proficiency:   proficiency === 'required' ? 'strong' : proficiency,
          evidence:      raw.evidence || ''
        })
      }
    } else {
      unrecognizedSkills.push(skillName)
    }
  }

  return { normalizedSkills, unrecognizedSkills }
}

function computeGap(candidateSkills, roleSkills) {
  const confirmedSkills = []  // strong match — candidate has it confidently
  const weakSkills      = []  // weak match — candidate has it but needs refresher
  const gapSkills       = []  // missing — candidate doesn't have it at all
  const surplusSkills   = []  // candidate has it, role doesn't need it

  // Build a map of candidateSkillId → proficiency for fast lookup
  const candidateMap = new Map()
  for (const s of candidateSkills) {
    candidateMap.set(s.skillId, s)
  }

  // Iterate over full role object so we have canonicalName
  for (const roleSkill of roleSkills) {
    if (candidateMap.has(roleSkill.skillId)) {
      const skill = candidateMap.get(roleSkill.skillId)
      if (skill.proficiency === 'weak') {
        weakSkills.push({
          skillId:       roleSkill.skillId,
          canonicalName: roleSkill.canonicalName,
          evidence:      skill.evidence || ''
        })
      } else {
        confirmedSkills.push({
          skillId:       roleSkill.skillId,
          canonicalName: roleSkill.canonicalName
        })
      }
    } else {
      // Pass both ID and name!
      gapSkills.push({ skillId: roleSkill.skillId, canonicalName: roleSkill.canonicalName })
    }
  }

  // Surplus calculation needs a set of role IDs
  const roleSet = new Set(roleSkills.map(s => s.skillId))
  for (const skill of candidateSkills) {
    if (!roleSet.has(skill.skillId)) {
      surplusSkills.push({ skillId: skill.skillId, canonicalName: skill.canonicalName })
    }
  }

  // Coverage: confirmed + weak both count toward coverage
  // (candidate has the skill — just needs reinforcement for weak ones)
  const coveragePercent = Math.round(
    ((confirmedSkills.length + weakSkills.length) / (roleSet.size || 1)) * 100
  ) || 0

  return {
    confirmedSkills,
    weakSkills,
    gapSkills,
    surplusSkills,
    gapCount:         gapSkills.length,
    weakCount:        weakSkills.length,
    coveragePercent
  }
}

// ---------------------------------------------------------------------------
// Stage 3A — Gap-to-Course Mapping
// ---------------------------------------------------------------------------

/**
 * For each gap skill, find the best matching course from the catalog.
 * Deterministic selection: level match → shortest duration → alphabetical.
 *
 * @param {object[]} gapSkills - sorted gap skills from computeGap
 * @param {object[]} candidateSkills - for level context
 * @returns {{ gapCourseMap: object, uncoveredGaps: string[] }}
 */
async function mapGapsToCourses(gapSkills, candidateSkills) {
  const gapCourseMap = {}  // { skillId: courseId }
  const uncoveredGaps = [] // skillIds with no catalog course
  const selectedCourseIds = new Set()

  for (const gapSkill of gapSkills) {
    // Already covered by a previously selected multi-skill course
    if (gapCourseMap[gapSkill.skillId]) continue

    const candidates = await catalogService.findCoursesBySkill(gapSkill.skillId)

    if (candidates.length === 0) {
      uncoveredGaps.push(gapSkill.skillId)
      continue
    }

    if (candidates.length === 1) {
      gapCourseMap[gapSkill.skillId] = candidates[0].courseId
      selectedCourseIds.add(candidates[0].courseId)

      // If this course covers other gap skills, map them too
      candidates[0].skillsCovered.forEach(sid => {
        if (gapSkills.some(gs => gs.skillId === sid) && !gapCourseMap[sid]) {
          gapCourseMap[sid] = candidates[0].courseId
        }
      })
      continue
    }

    // Multiple candidates — deterministic selection
    // Determine preferred level
    let preferredLevel
    if (gapSkill._severity === 'weak') {
      // Weak → prefer next level up from candidate's current level
      const currentOrd = levelToOrdinal(gapSkill.candidateLevel)
      preferredLevel = currentOrd < 1 ? 'intermediate' : 'advanced'
    } else {
      // Missing → prefer beginner
      preferredLevel = 'beginner'
    }
    const preferredOrd = levelToOrdinal(preferredLevel)

    const sorted = [...candidates].sort((a, b) => {
      // Step 1: closest level to preferred
      const aDist = Math.abs(levelToOrdinal(a.level) - preferredOrd)
      const bDist = Math.abs(levelToOrdinal(b.level) - preferredOrd)
      if (aDist !== bDist) return aDist - bDist

      // Step 2: shortest duration
      if (a.durationHours !== b.durationHours) return a.durationHours - b.durationHours

      // Step 3: alphabetical courseId
      return a.courseId.localeCompare(b.courseId)
    })

    const selected = sorted[0]
    gapCourseMap[gapSkill.skillId] = selected.courseId
    selectedCourseIds.add(selected.courseId)

    // Map other gap skills this course covers
    selected.skillsCovered.forEach(sid => {
      if (gapSkills.some(gs => gs.skillId === sid) && !gapCourseMap[sid]) {
        gapCourseMap[sid] = selected.courseId
      }
    })
  }

  return { gapCourseMap, uncoveredGaps }
}

// ---------------------------------------------------------------------------
// Stage 3B — Prerequisite Expansion
// ---------------------------------------------------------------------------

/**
 * Recursively resolve prerequisites for a course.
 * Skips prerequisites only if candidate clearly covers all skills.
 *
 * @param {string} courseId
 * @param {object[]} candidateSkills - normalized candidate skills
 * @param {Set} visited - prevents duplicates and cycles
 * @returns {string[]} ordered course chain (prerequisites first)
 */
async function resolvePrerequisites(courseId, candidateSkills, visited = new Set()) {
  if (visited.has(courseId)) return []

  visited.add(courseId)

  const course = await catalogService.getCourseById(courseId)
  if (!course) return []

  if (!course.prerequisites || course.prerequisites.length === 0) {
    return [courseId]
  }

  const candidateSkillIds = new Set(candidateSkills.map(s => s.skillId))
  const result = []

  for (const prereqId of course.prerequisites) {
    const prereqCourse = await catalogService.getCourseById(prereqId)
    if (!prereqCourse) continue

    // Conservative skip: only skip if candidate clearly covers ALL prereq skills
    const candidateClearlyCovers = prereqCourse.skillsCovered.every(
      skillId => candidateSkillIds.has(skillId)
    )

    if (candidateClearlyCovers) continue
    if (visited.has(prereqId)) continue

    const resolvedPrereqs = await resolvePrerequisites(prereqId, candidateSkills, visited)
    result.push(...resolvedPrereqs)
  }

  result.push(courseId)
  return result
}

// ---------------------------------------------------------------------------
// Stage 3C — Topological Sort (Kahn's Algorithm)
// ---------------------------------------------------------------------------

/**
 * Deterministic topological sort using Kahn's algorithm.
 * Alphabetical tie-breaking ensures same input → same output.
 *
 * @param {string[]} courseIds - deduplicated course IDs
 * @param {object[]} allCourseDocuments - course objects for these IDs
 * @returns {{ orderedCourseIds: string[], isTruncated: boolean }}
 */
function topologicalSort(courseIds, allCourseDocuments) {
  const MAX_ROADMAP_LENGTH = 12

  const courseIdSet = new Set(courseIds)
  const inDegree = {}
  const adjList = {}

  // Initialize
  for (const id of courseIds) {
    inDegree[id] = 0
    adjList[id] = []
  }

  // Build edges (only within our courseId set)
  for (const course of allCourseDocuments) {
    if (!courseIdSet.has(course.courseId)) continue
    for (const prereqId of (course.prerequisites || [])) {
      if (courseIdSet.has(prereqId)) {
        inDegree[course.courseId] = (inDegree[course.courseId] || 0) + 1
        if (!adjList[prereqId]) adjList[prereqId] = []
        adjList[prereqId].push(course.courseId)
      }
    }
  }

  // Initialize queue with zero in-degree nodes, sorted alphabetically
  let queue = courseIds
    .filter(id => inDegree[id] === 0)
    .sort()

  const result = []

  while (queue.length > 0) {
    const current = queue.shift()
    result.push(current)

    for (const dependent of (adjList[current] || [])) {
      inDegree[dependent] -= 1
      if (inDegree[dependent] === 0) {
        queue.push(dependent)
        queue.sort() // Maintain deterministic ordering
      }
    }
  }

  // Cycle detection
  if (result.length !== courseIds.length) {
    const error = new Error('Internal catalog error. Contact support.')
    error.code = 'CATALOG_CYCLE_ERROR'
    throw error
  }

  // Truncation with priority protection
  let isTruncated = false
  if (result.length > MAX_ROADMAP_LENGTH) {
    isTruncated = true
    // Keep first MAX_ROADMAP_LENGTH items (topological order already prioritizes
    // prerequisites first, so direct gap courses with their chains are preserved)
    return {
      orderedCourseIds: result.slice(0, MAX_ROADMAP_LENGTH),
      isTruncated: true
    }
  }

  return { orderedCourseIds: result, isTruncated }
}

// ---------------------------------------------------------------------------
// Stage 3D — Reasoning Trace Generation
// ---------------------------------------------------------------------------

// Add weakSkillIds as a 5th parameter
function generateReasoningTrace(
  orderedCourseIds,
  allCourseDocuments,
  gapCourseMap,
  skillTaxonomy,
  weakSkillEvidenceMap = {} // NEW: skillId -> evidence
) {
  const weakSet = new Set(Object.keys(weakSkillEvidenceMap))
  const courseMap = new Map()
  allCourseDocuments.forEach(c => courseMap.set(c.courseId, c))

  const skillMap = new Map()
  skillTaxonomy.forEach(s => skillMap.set(s.skillId, s))

  // Build reverse gapCourseMap: courseId → skillIds it addresses
  const courseToGapSkills = new Map()
  for (const [skillId, courseId] of Object.entries(gapCourseMap)) {
    if (!courseToGapSkills.has(courseId)) courseToGapSkills.set(courseId, [])
    courseToGapSkills.get(courseId).push(skillId)
  }

  // Build prerequisite-for lookup: courseId → which later courses depend on it
  const isPrerequisiteForMap = new Map()
  for (const course of allCourseDocuments) {
    for (const prereqId of (course.prerequisites || [])) {
      if (orderedCourseIds.includes(prereqId) && orderedCourseIds.includes(course.courseId)) {
        if (!isPrerequisiteForMap.has(prereqId)) isPrerequisiteForMap.set(prereqId, [])
        isPrerequisiteForMap.get(prereqId).push(course.courseId)
      }
    }
  }

  const SKILL_ROLE_CONTEXT = {
    'kubernetes':       'managing containerized services at scale',
    'docker':           'packaging and deploying applications consistently',
    'cicd':             'automating build, test, and deployment pipelines',
    'postgresql':       'querying and managing relational databases',
    'python':           'building backend services and automation scripts',
    'sql':              'querying and managing relational databases',
    'linux':            'server administration and DevOps workflows',
    'aws':              'hosting and scaling cloud infrastructure',
    'terraform':        'provisioning and managing infrastructure as code',
    'react':            'building component-driven user interfaces',
    'typescript':       'writing type-safe, scalable frontend code',
    'system-design':    'architecting distributed systems and services',
    'microservices':    'decomposing and scaling backend services',
    'authentication':   'securing APIs and managing user identity',
    'unit-testing':     'verifying code correctness and preventing regressions',
    'agile':            'running iterative, collaborative development cycles',
    'data-analysis':    'turning raw data into actionable business insights',
    'machine-learning': 'building predictive models and intelligent features',
    'power-bi':         'creating business intelligence dashboards and reports',
    'tableau':          'visualizing data for stakeholder communication',
    'warehouse-ops':    'managing day-to-day warehouse and distribution operations',
    'health-safety':    'ensuring regulatory compliance and worker safety',
    'team-leadership':  'managing and developing operational staff',
    'recruitment':      'sourcing, screening, and hiring candidates',
    'employee-relations': 'managing HR compliance and staff wellbeing',
    'supply-chain':     'coordinating procurement, logistics, and inventory flow'
  }

  const getRoleContext = (skillId) => SKILL_ROLE_CONTEXT[skillId] || 'supporting core role responsibilities'

  const MISSING_OPENERS = [
    (skill, ctx) => `Your profile shows no experience with ${skill}. The role depends on it for ${ctx}.`,
    (skill, ctx) => `The role requires ${skill} for ${ctx}. Your resume doesn't show this yet.`,
    (skill, ctx) => `${skill} doesn't appear in your resume. The role uses it for ${ctx}.`,
    (skill, ctx) => `Your background doesn't yet cover ${skill}, which the role needs for ${ctx}.`
  ]

  const roadmap = []

  for (let i = 0; i < orderedCourseIds.length; i++) {
    const courseId = orderedCourseIds[i]
    const course = courseMap.get(courseId)
    if (!course) continue

    const addressedSkillIds = courseToGapSkills.get(courseId) || []
    const isDirectGapCourse = addressedSkillIds.length > 0

    // Build skillsAddressed with canonicalNames
    const skillsAddressed = addressedSkillIds.map(sid => {
      const skill = skillMap.get(sid)
      return skill
        ? { skillId: sid, canonicalName: skill.canonicalName }
        : { skillId: sid, canonicalName: sid }
    })

    // Build isPrerequisiteFor (course titles)
    const prereqForIds = isPrerequisiteForMap.get(courseId) || []
    const isPrerequisiteFor = prereqForIds
      .map(id => courseMap.get(id)?.title)
      .filter(Boolean)

    // Generate reasoning string
    let reasoning = ''

    if (isDirectGapCourse && addressedSkillIds.length > 1) {
      // Case 4: multi-skill course
      const names = addressedSkillIds
        .map(sid => skillMap.get(sid)?.canonicalName || sid)
        .join(' and ')
      const isTwo = addressedSkillIds.length === 2
      reasoning = `This course addresses ${addressedSkillIds.length} gaps in your profile simultaneously: ${names} are ${isTwo ? 'both' : 'all'} required by the role and ${isTwo ? 'neither appears' : 'none appear'} in your resume.`
    } else if (isDirectGapCourse) {
      const sid = addressedSkillIds[0]
      const canonName = skillMap.get(sid)?.canonicalName || sid
      const roleContext = getRoleContext(sid)

      if (weakSet.has(sid)) {
        // Case 2: weak skill
        const evidence = weakSkillEvidenceMap[sid]
        if (evidence) {
          reasoning = `Your resume mentions '${evidence}' — the role expects ${roleContext} at a production level. This course closes the depth gap.`
        } else {
          reasoning = `Your profile suggests limited hands-on experience with ${canonName}. The role expects ${roleContext} in production environments. This course bridges the gap between exposure and role-level proficiency.`
        }
      } else {
        // Case 1: missing required skill
        const opener = MISSING_OPENERS[i % MISSING_OPENERS.length](canonName, roleContext)
        reasoning = `${opener} This course builds that foundation from scratch.`
      }
    } else if (isPrerequisiteFor.length > 0) {
      // Case 3: prerequisite
      const depCourseId = prereqForIds[0]
      const depCourseTitle = courseMap.get(depCourseId)?.title || depCourseId
      const reqSkillId = course.skillsCovered?.[0] || 'foundation'
      const canonName = skillMap.get(reqSkillId)?.canonicalName || reqSkillId
      
      reasoning = `${course.title} comes before ${depCourseTitle} because ${depCourseTitle} assumes ${canonName} knowledge. Since ${canonName} isn't confirmed in your profile, this foundation is included first.`
    } else {
      // Fallback
      reasoning = `"${course.title}" supports the learning path for the target role.`
    }

    roadmap.push({
      order: i + 1,
      courseId: course.courseId,
      title: course.title,
      description: course.description || '',
      skillsAddressed,
      isPrerequisiteFor,
      reasoning,
      durationHours: course.durationHours,
      level: course.level,
      domain: course.domain,
      isWeakSkill: addressedSkillIds.some(sid => weakSet.has(sid)),
      isDirectGap: isDirectGapCourse
    })
  }

  return roadmap
}

// ---------------------------------------------------------------------------
// Pipeline Orchestrator
// ---------------------------------------------------------------------------

/**
 * Single public entry point. Calls all stages in sequence.
 * Always returns the same top-level shape.
 *
 * @param {string[]} rawResumeSkills - raw skill strings from resume extraction
 * @param {string[]} rawJdSkills - raw skill strings from JD extraction
 * @returns {object} analysis result
 */
async function runAnalysis(rawResumeSkills, rawJdSkills) {

  const taxonomy = await catalogService.getTaxonomy()
  const allActiveCourses = await catalogService.getAllActiveCourses()
  const fullCurriculumHours = allActiveCourses.reduce((sum, c) => sum + (c.durationHours || 0), 0)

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
  // Pass the full roleSkills array so we get canonical names in gapSkills
  const gapResult = computeGap(candidateSkills, roleSkills)

  // Weak skills also go into the roadmap — they need refresher courses
  // Combine gap + weak for course lookup
  const skillsNeedingCourses = [
    ...gapResult.gapSkills.map(s => ({ ...s, _severity: 'missing' })),
    ...gapResult.weakSkills.map(s => ({ ...s, _severity: 'weak' }))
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

  const weakSkillEvidenceMap = {}
  gapResult.weakSkills.forEach(s => weakSkillEvidenceMap[s.skillId] = s.evidence)

  const roadmap = generateReasoningTrace(
    orderedCourseIds,
    allCourseDocs,
    gapCourseMap,
    taxonomy,
    weakSkillEvidenceMap
  )

  const roadmapHours = roadmap.reduce((sum, c) => sum + (c.durationHours || 0), 0)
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

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = {
  normalizeSkills,
  computeGap,
  mapGapsToCourses,
  resolvePrerequisites,
  topologicalSort,
  generateReasoningTrace,
  runAnalysis
}
