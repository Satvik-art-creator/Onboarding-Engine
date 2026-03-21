/**
 * validateUpload.js
 *
 * Validates the /api/analyze request:
 *   - mode must be 'file' or 'text'
 *   - resume content must be present
 *   - jobDescription content must be present
 *
 * Throws MISSING_INPUT or INVALID_MODE with structured error objects.
 */

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

function validateUpload(req, res, next) {
  const mode = req.body.mode

  // Mode validation
  if (!mode || !['file', 'text'].includes(mode)) {
    return next({
      code: 'INVALID_MODE',
      message: 'Request mode must be "file" or "text".'
    })
  }

  if (mode === 'file') {
    // File mode: expect multer-parsed files
    const resumeFile = req.files?.resume?.[0]
    const jdFile = req.files?.jobDescription?.[0]

    if (!resumeFile) {
      return next({
        code: 'MISSING_INPUT',
        message: 'Resume file is required in file mode.'
      })
    }

    if (!jdFile && req.body.jdMode !== 'template') {
      return next({
        code: 'MISSING_INPUT',
        message: 'Job description file is required in file mode.'
      })
    }

    // File size guard
    if (resumeFile.size > MAX_FILE_SIZE) {
      return next({
        code: 'FILE_TOO_LARGE',
        message: `Resume file exceeds maximum size of ${MAX_FILE_SIZE / (1024 * 1024)}MB.`
      })
    }

    if (jdFile && jdFile.size > MAX_FILE_SIZE) {
      return next({
        code: 'FILE_TOO_LARGE',
        message: `Job description file exceeds maximum size of ${MAX_FILE_SIZE / (1024 * 1024)}MB.`
      })
    }
  } else {
    // Text mode: expect pasted text fields
    const resumeText = req.body.resumeText
    const jdText = req.body.jobDescriptionText

    if (!resumeText || typeof resumeText !== 'string' || resumeText.trim().length < 100) {
      return next({
        code: 'MISSING_INPUT',
        message: 'Resume text is required and must be at least 100 characters in text mode.'
      })
    }

    if ((!jdText || typeof jdText !== 'string' || jdText.trim().length < 100) && req.body.jdMode !== 'template') {
      return next({
        code: 'MISSING_INPUT',
        message: 'Job description text is required and must be at least 100 characters in text mode.'
      })
    }
  }

  next()
}

module.exports = validateUpload
