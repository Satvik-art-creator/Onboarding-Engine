/**
 * routes/analyze.js
 *
 * POST /api/analyze — full end-to-end analysis pipeline.
 * GET  /api/results/:sessionId — optional session retrieval.
 *
 * Execution order:
 *   multer → validateUpload → rateLimiter → parse → extract → analyze → respond
 *
 * Route is thin — all business logic lives in services.
 */

const express = require('express')
const multer = require('multer')
const validateUpload = require('../middleware/validateUpload')
const { analyzeLimiter } = require('../middleware/rateLimiter')
const fileParser = require('../utils/fileParser')
const extractionService = require('../services/extractionService')
const adaptivePathingService = require('../services/adaptivePathingService')
const catalogService = require('../services/catalogService')

const router = express.Router()

// Multer config — memory storage, 5MB limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'text/plain']
    if (allowed.includes(file.mimetype)) {
      cb(null, true)
    } else {
      const err = new Error(`Unsupported file type: ${file.mimetype}. Only PDF and TXT files are accepted.`)
      err.code = 'INVALID_FILE_TYPE'
      cb(err)
    }
  }
}).fields([
  { name: 'resume', maxCount: 1 },
  { name: 'jobDescription', maxCount: 1 }
])

// ---------------------------------------------------------------------------
// GET /api/catalog/templates
// ---------------------------------------------------------------------------

router.get('/catalog/templates', async (req, res, next) => {
  try {
    const templates = await catalogService.getAllTemplates()
    res.json({
      success: true,
      data: { templates, count: templates.length },
      error: null,
      warnings: []
    })
  } catch (err) {
    next(err)
  }
})

// ---------------------------------------------------------------------------
// POST /api/analyze
// ---------------------------------------------------------------------------

router.post(
  '/analyze',
  // Step 1: Parse multipart
  (req, res, next) => {
    upload(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next({
            code: 'FILE_TOO_LARGE',
            message: 'File exceeds the maximum allowed size of 5MB.'
          })
        }
        if (err.code === 'INVALID_FILE_TYPE') {
          return next(err)
        }
        return next({
          code: 'INTERNAL_ERROR',
          message: err.message || 'File upload failed.'
        })
      }
      next()
    })
  },
  // Step 2: Validate upload
  validateUpload,
  // Step 3: Rate limit
  analyzeLimiter,
  async (req, res, next) => {
    try {
      const mode        = req.body.mode || 'file'
      const jdMode      = req.body.jdMode || 'file'
      const templateId  = req.body.templateId || null

      let resumeText, jdText
      let jdSkills = null

      // --- Parse or load text ---
      if (mode === 'file') {
        const resumeFile = req.files.resume[0]
        resumeText = await fileParser.extractText(resumeFile.buffer, resumeFile.mimetype)
        
        if (jdMode !== 'template') {
          const jdFile = req.files.jobDescription[0]
          jdText = await fileParser.extractText(jdFile.buffer, jdFile.mimetype)
        }
      } else {
        // text mode
        resumeText = req.body.resumeText.trim()
        
        if (jdMode !== 'template') {
          jdText = req.body.jobDescriptionText.trim()
        }
      }

      // --- Extract skills ---
      let extraction
      if (jdMode === 'template') {
        if (!templateId) {
          return next({ code: 'MISSING_JD', message: 'Template ID is required when using template mode.' })
        }
        const template = await catalogService.getRoleTemplate(templateId)
        if (!template) {
          return next({ code: 'MISSING_JD', message: 'Role template not found.' })
        }
        
        jdSkills = template.requiredSkills.map(rs => ({
          name:        rs.skillId,
          proficiency: 'required'
        }))

        // Still need to extract resume skills!
        const resumeExtraction = await extractionService.extractSkills(resumeText, "")
        extraction = {
          resumeSkills: resumeExtraction.resumeSkills,
          jdSkills,
          extractionMode: resumeExtraction.extractionMode
        }
      } else {
        extraction = await extractionService.extractSkills(resumeText, jdText)
      }

      // --- Run deterministic analysis ---
      const result = await adaptivePathingService.runAnalysis(
        extraction.resumeSkills,
        extraction.jdSkills
      )

      // Inject extraction mode into meta
      result.meta.extractionMode = extraction.extractionMode

      // --- Optional session persistence ---
      let sessionId = null
      if (process.env.ENABLE_SESSION_PERSISTENCE === 'true') {
        sessionId = await catalogService.saveSession(result)
      }

      // --- Return success envelope ---
      const responseData = {
        ...result,
        ...(sessionId ? { sessionId } : {})
      }

      res.json({
        success: true,
        status: result.status, // 'OK' or 'NO_GAP_FOUND'
        data: responseData,
        error: null,
        warnings: []
      })

    } catch (err) {
      next(err)
    }
  }
)

// ---------------------------------------------------------------------------
// GET /api/results/:sessionId (optional)
// ---------------------------------------------------------------------------

router.get('/results/:sessionId', async (req, res, next) => {
  try {
    if (process.env.ENABLE_SESSION_PERSISTENCE !== 'true') {
      return next({
        code: 'SESSION_NOT_FOUND',
        message: 'Session persistence is not enabled.'
      })
    }

    const result = await catalogService.getSession(req.params.sessionId)

    if (!result) {
      return next({
        code: 'SESSION_NOT_FOUND',
        message: 'No analysis result found for this session ID.'
      })
    }

    res.json({
      success: true,
      status: result.status || 'OK',
      data: result,
      error: null,
      warnings: []
    })
  } catch (err) {
    next(err)
  }
})

module.exports = router
