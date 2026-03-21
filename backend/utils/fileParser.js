/**
 * fileParser.js
 *
 * Extracts plain text from uploaded resume/JD files.
 * Supports PDF (via pdf-parse) and TXT (via utf8 decode).
 *
 * Contract (from SYSTEM_ARCHITECTURE.md Step 5):
 *   async extractText(buffer, mimetype) => string
 *
 * Throws:
 *   INVALID_FILE_TYPE — unsupported file type
 *   FILE_PARSE_ERROR  — empty/unusable text extracted
 */

const pdfParse = require('pdf-parse')

const MIN_TEXT_LENGTH = 50 // chars — below this, content is too sparse to be usable

const SUPPORTED_TYPES = new Set([
  'application/pdf',
  'text/plain'
])

/**
 * Extract plain text from a file buffer.
 *
 * @param {Buffer} buffer - file content
 * @param {string} mimetype - MIME type of the file
 * @returns {string} extracted text
 * @throws {{ code: string, message: string }}
 */
async function extractText(buffer, mimetype) {
  if (!buffer || buffer.length === 0) {
    throw {
      code: 'FILE_PARSE_ERROR',
      message: 'File is empty or could not be read.'
    }
  }

  if (!SUPPORTED_TYPES.has(mimetype)) {
    throw {
      code: 'INVALID_FILE_TYPE',
      message: `Unsupported file type: ${mimetype}. Only PDF and TXT files are accepted.`
    }
  }

  let text = ''

  if (mimetype === 'application/pdf') {
    try {
      const data = await pdfParse(buffer)
      text = (data.text || '').trim()
    } catch (err) {
      throw {
        code: 'FILE_PARSE_ERROR',
        message: 'Failed to extract text from PDF. The file may be scanned, image-based, or corrupted.'
      }
    }
  } else {
    // text/plain
    text = buffer.toString('utf8').trim()
  }

  // Sparseness guard
  if (text.length < MIN_TEXT_LENGTH) {
    throw {
      code: 'FILE_PARSE_ERROR',
      message: `Extracted text is too short (${text.length} chars). The file may be scanned, image-based, or nearly empty.`
    }
  }

  return text
}

module.exports = { extractText }
