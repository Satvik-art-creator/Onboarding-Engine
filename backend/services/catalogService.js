/**
 * catalogService.js
 *
 * Data access layer for taxonomy, courses, and role templates.
 * JSON-first by default. Mongo optional.
 *
 * Contract (from BACKEND_STRUCTURE.md / SYSTEM_ARCHITECTURE.md):
 *   initializeDataSource()
 *   getTaxonomy()
 *   findCoursesBySkill(skillId)
 *   getCourseById(courseId)
 *   getCoursesByIds(courseIds)
 *   getTemplates()
 *   getTemplateById(templateId)
 *   saveSession(result)
 *   getSession(sessionId)
 *
 * Rules:
 *   - Load once at startup, cache in memory
 *   - No business logic from the algorithm layer
 *   - No repeated queries for static data during analysis
 *   - Only active records are served
 */

const path = require('path')
const { v4: uuidv4 } = require('uuid')

// ---------------------------------------------------------------------------
// In-memory caches and indexes
// ---------------------------------------------------------------------------

let skillsCache = []          // all active skill documents
let coursesCache = []         // all active course documents
let templatesCache = []       // all active role templates

const skillByIdIndex = new Map()       // skillId -> skill
const aliasIndex = new Map()           // lowercased alias -> skillId
const courseByIdIndex = new Map()      // courseId -> course
const coursesBySkillIndex = new Map()  // skillId -> course[]
const templateByIdIndex = new Map()   // templateId -> template

let initialized = false

// ---------------------------------------------------------------------------
// Index builders
// ---------------------------------------------------------------------------

function buildSkillIndexes(skills) {
  skillByIdIndex.clear()
  aliasIndex.clear()

  skills.forEach(skill => {
    skillByIdIndex.set(skill.skillId, skill)

    // Index canonicalName and skillId as implicit aliases
    aliasIndex.set(skill.skillId.toLowerCase(), skill.skillId)
    aliasIndex.set(skill.canonicalName.toLowerCase(), skill.skillId)

    // Index explicit aliases
    skill.aliases.forEach(alias => {
      aliasIndex.set(alias.toLowerCase().trim(), skill.skillId)
    })
  })
}

function buildCourseIndexes(courses) {
  courseByIdIndex.clear()
  coursesBySkillIndex.clear()

  courses.forEach(course => {
    courseByIdIndex.set(course.courseId, course)

    course.skillsCovered.forEach(skillId => {
      if (!coursesBySkillIndex.has(skillId)) {
        coursesBySkillIndex.set(skillId, [])
      }
      coursesBySkillIndex.get(skillId).push(course)
    })
  })
}

function buildTemplateIndexes(templates) {
  templateByIdIndex.clear()

  templates.forEach(template => {
    templateByIdIndex.set(template.templateId, template)
  })
}

// ---------------------------------------------------------------------------
// JSON data loader (default mode)
// ---------------------------------------------------------------------------

function loadJsonData() {
  const dataDir = path.join(__dirname, '..', 'data')

  let rawSkills, rawCourses, rawTemplates

  try {
    rawSkills = require(path.join(dataDir, 'skills.seed.json'))
  } catch (err) {
    throw {
      code: 'CATALOG_VALIDATION_ERROR',
      message: 'Failed to load skills.seed.json: ' + err.message
    }
  }

  try {
    rawCourses = require(path.join(dataDir, 'courses.seed.json'))
  } catch (err) {
    throw {
      code: 'CATALOG_VALIDATION_ERROR',
      message: 'Failed to load courses.seed.json: ' + err.message
    }
  }

  try {
    rawTemplates = require(path.join(dataDir, 'roleTemplates.seed.json'))
  } catch (err) {
    // Templates are optional — warn but don't fail
    console.warn('roleTemplates.seed.json not found — templates will be empty')
    rawTemplates = []
  }

  // Filter to active records only
  const activeSkills = rawSkills.filter(s => s.isActive !== false)
  const activeCourses = rawCourses.filter(c => c.isActive !== false)
  const activeTemplates = rawTemplates.filter(t => t.isActive !== false)

  return {
    skills: activeSkills,
    courses: activeCourses,
    templates: activeTemplates
  }
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------

async function initializeDataSource() {
  const useMongo = process.env.ENABLE_MONGO === 'true'

  if (useMongo) {
    const mongoose = require('mongoose')
    try {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/onboarding-engine')
      console.log('Connected to MongoDB for session persistence')
    } catch (err) {
      console.error('Failed to connect to MongoDB, sessions will not persist:', err.message)
    }
  }

  // JSON-first default
  const data = loadJsonData()

  skillsCache = data.skills
  coursesCache = data.courses
  templatesCache = data.templates

  buildSkillIndexes(skillsCache)
  buildCourseIndexes(coursesCache)
  buildTemplateIndexes(templatesCache)

  initialized = true

  console.log(
    `Catalog loaded: ${skillsCache.length} skills, ` +
    `${coursesCache.length} courses, ` +
    `${templatesCache.length} templates ` +
    `(${aliasIndex.size} alias entries indexed)`
  )
}

// ---------------------------------------------------------------------------
// Guard
// ---------------------------------------------------------------------------

function ensureInitialized() {
  if (!initialized) {
    throw {
      code: 'CATALOG_VALIDATION_ERROR',
      message: 'Catalog service not initialized. Call initializeDataSource() first.'
    }
  }
}

// ---------------------------------------------------------------------------
// Public service functions
// ---------------------------------------------------------------------------

/**
 * Return all active skills (full taxonomy).
 * Used by normalizeSkills() in the algorithm layer.
 */
async function getTaxonomy() {
  ensureInitialized()
  return skillsCache
}

/**
 * Return the prebuilt alias -> skillId index.
 * Used by normalizeSkills() for exact alias matching.
 */
function getAliasIndex() {
  ensureInitialized()
  return aliasIndex
}

/**
 * Find all active courses where skillsCovered contains the given skillId.
 * Used by mapGapsToCourses() in the algorithm layer.
 */
async function findCoursesBySkill(skillId) {
  ensureInitialized()
  return coursesBySkillIndex.get(skillId) || []
}

/**
 * Get a single course by courseId.
 * Used by resolvePrerequisites() in the algorithm layer.
 */
async function getCourseById(courseId) {
  ensureInitialized()
  return courseByIdIndex.get(courseId) || null
}

/**
 * Get multiple courses by courseId array.
 * Used by topologicalSort() and generateReasoningTrace().
 */
async function getCoursesByIds(courseIds) {
  ensureInitialized()
  return courseIds
    .map(id => courseByIdIndex.get(id))
    .filter(Boolean)
}

/**
 * Return all active role templates.
 * Optional helper for demo/testing.
 */
async function getTemplates() {
  ensureInitialized()
  return templatesCache
}

/**
 * Get a single role template by templateId.
 * Optional helper for demo/testing.
 */
async function getTemplateById(templateId) {
  ensureInitialized()
  return templateByIdIndex.get(templateId) || null
}

async function getRoleTemplate(templateId) {
  ensureInitialized()
  // Data is loaded from JSON into templatesCache, so we just use the index
  return templateByIdIndex.get(templateId) || null
}

async function getAllTemplates() {
  ensureInitialized()
  // the hard rules said: getAllTemplates() returns templates sorted by domain for consistent ordering
  return [...templatesCache].sort((a, b) => a.domain.localeCompare(b.domain))
}

/**
 * Save an analysis result for optional session persistence.
 * Only works if ENABLE_SESSION_PERSISTENCE=true and a persistence backend exists.
 * Returns sessionId or null.
 */
async function saveSession(sessionDoc) {
  const AnalysisResult = require('../models/AnalysisResult')
  // The route passes the raw analysis result, which lacks a sessionId.
  // We must generate it here before creating the Mongoose document.
  const sessionId = uuidv4()
  const docToSave = { ...sessionDoc, sessionId }
  const doc = await AnalysisResult.create(docToSave)
  return doc.sessionId
}

/**
 * Retrieve a persisted analysis result by sessionId.
 * Returns the result or null.
 */
async function getSession(sessionId) {
  const AnalysisResult = require('../models/AnalysisResult')
  return AnalysisResult.findOne({ sessionId }).lean()
}

async function getAllActiveCourses() {
  ensureInitialized()
  // The spec requested Course.find({ isActive: true }).lean() but we operate on JSON cache
  return coursesCache
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = {
  initializeDataSource,
  getTaxonomy,
  getAliasIndex,
  findCoursesBySkill,
  getCourseById,
  getCoursesByIds,
  getTemplates,
  getTemplateById,
  getRoleTemplate,
  getAllTemplates,
  saveSession,
  getSession,
  getAllActiveCourses
}
