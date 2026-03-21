/**
 * extractionService.js
 *
 * LLM-first structured skill extraction with deterministic fallback.
 * AI is allowed HERE and ONLY HERE for extraction.
 *
 * Contract (from SYSTEM_ARCHITECTURE.md Step 6):
 *   async extractSkills(resumeText, jdText) => {
 *     resumeSkills: string[],
 *     jdSkills: string[],
 *     extractionMode: 'llm' | 'fallback'
 *   }
 *
 * Rules:
 *   - LLM used ONLY for extraction, never for recommendations
 *   - Retry once on transient/provider failure
 *   - Fall back to deterministic alias scanning if LLM fails
 *   - Throw LLM_UNAVAILABLE only if provider AND fallback both fail
 *   - Return extractionMode so behavior is transparent
 */

const catalogService = require('./catalogService')

// ---------------------------------------------------------------------------
// LLM Provider Abstraction
// ---------------------------------------------------------------------------

/**
 * Call the configured LLM provider with a prompt.
 * Supports OpenAI and Groq via their respective SDKs.
 *
 * @param {string} prompt - the extraction prompt
 * @returns {string} raw LLM response text
 */
async function callProvider(prompt) {
  const provider = (process.env.LLM_PROVIDER || 'openai').toLowerCase()

  if (provider === 'groq') {
    const Groq = require('groq-sdk')
    const client = new Groq({ apiKey: process.env.GROQ_API_KEY })
    const response = await client.chat.completions.create({
      model: process.env.GROQ_MODEL || 'llama3-70b-8192',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      max_tokens: 1024,
      response_format: { type: 'json_object' }
    }, {
      timeout: parseInt(process.env.LLM_TIMEOUT) || 30000 // 30s default
    })
    return response.choices[0]?.message?.content || ''
  }

  // Default: OpenAI
  const OpenAI = require('openai')
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const response = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0,
    max_tokens: 1024,
    response_format: { type: 'json_object' }
  }, {
    timeout: parseInt(process.env.LLM_TIMEOUT) || 30000 // 30s default
  })
  return response.choices[0]?.message?.content || ''
}

// ---------------------------------------------------------------------------
// Extraction Prompts
// ---------------------------------------------------------------------------

function buildExtractionPrompt(resumeText, jdText) {
  return `You are a skill extraction engine. Your job is to extract skills and
proficiency levels from resume and job description text.

Given a resume and a job description, return a JSON object with
exactly this structure:

{
  "resumeSkills": [
    { "name": "Python", "proficiency": "strong", "evidence": "" },
    { "name": "Docker", "proficiency": "weak", "evidence": "familiar with Docker" }
  ],
  "jdSkills": [
    { "name": "Python", "proficiency": "required" },
    { "name": "Docker", "proficiency": "required" }
  ]
}

Rules for resumeSkills proficiency:
- "strong": skill is used professionally, listed without qualification,
  mentioned with years of experience, or described with words like
  proficient / expert / experienced / advanced. Set "evidence" to "".
- "weak": skill is prefixed or described with words like:
  "familiar with", "basic", "some experience with", "exposure to",
  "learning", "beginner", "working knowledge of", "introductory",
  "dabbled in", "currently studying".
  Set "evidence" to the exact short phrase from the resume that indicates weak proficiency. Keep it under 8 words.
- When in doubt, default to "strong" and set "evidence" to "".

Rules for jdSkills:
- Always use "required" for all jdSkills — do not infer levels from JD

General rules:
- Extract only skills, tools, technologies, frameworks, methodologies
- Include soft skills only if explicitly named (Agile, Scrum, etc.)
- Do NOT infer skills not written — extract only what is stated
- Do NOT add explanation, commentary, or markdown
- Return ONLY the JSON object. No preamble. No conclusion.
- Keep skill names concise — 1 to 4 words maximum

Resume text:
"""
${resumeText.substring(0, 6000)}
"""

Job description text:
"""
${jdText.substring(0, 6000)}
"""`
}

// ---------------------------------------------------------------------------
// Schema Validation
// ---------------------------------------------------------------------------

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
    // evidence is optional (can be string or absent)
    if (s.evidence !== undefined && typeof s.evidence !== 'string') return false
  }

  // jdSkills must be array of { name, proficiency: 'required' }
  for (const s of parsed.jdSkills) {
    if (typeof s !== 'object') return false
    if (typeof s.name !== 'string') return false
  }

  return true
}

function validateExtractionSchema(rawJson) {
  let parsed
  try {
    parsed = JSON.parse(rawJson)
  } catch (err) {
    throw new Error('LLM output is not valid JSON')
  }

  if (!validateResponse(parsed)) {
    throw new Error('LLM output invalid schema')
  }

  return parsed
}

// ---------------------------------------------------------------------------
// LLM Extraction (with retry)
// ---------------------------------------------------------------------------

/**
 * Attempt LLM extraction for a single text input.
 * Retries once on transient failure.
 *
 * @param {string} prompt
 * @returns {object} extracted skills object { resumeSkills, jdSkills }
 * @throws {Error} if both attempts fail
 */
async function extractWithLLM(prompt) {
  let lastError

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callProvider(prompt)
      const parsed = validateExtractionSchema(raw)
      return parsed
    } catch (err) {
      lastError = err
      if (attempt === 0) {
        // Brief pause before retry
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    }
  }

  throw lastError
}

// ---------------------------------------------------------------------------
// Deterministic Fallback Extraction
// ---------------------------------------------------------------------------

/**
 * Scan text against the taxonomy alias index.
 * Pure text matching — no LLM involved.
 *
 * @param {string} text - resume or JD text
 * @returns {string[]} matched canonical skill names
 */
function extractWithFallback(text) {
  const aliasIndex = catalogService.getAliasIndex()
  const textLower = text.toLowerCase()
  const foundSkillIds = new Set()
  const foundNames = []

  // Get all aliases sorted by length (longest first to prefer specific matches)
  const aliases = [...aliasIndex.entries()]
    .sort((a, b) => b[0].length - a[0].length)

  for (const [alias, skillId] of aliases) {
    if (foundSkillIds.has(skillId)) continue

    // Word boundary check: alias must appear as a standalone term
    // Use a simple boundary check with regex
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`(?:^|[\\s,;()\\[\\]•\\-/|])${escaped}(?:$|[\\s,;()\\[\\]•\\-/|.])`, 'i')

    if (pattern.test(textLower)) {
      foundSkillIds.add(skillId)
      // Return the alias as-is (the normalization layer will handle canonical mapping)
      foundNames.push(alias)
    }
  }

  return foundNames
}

// ---------------------------------------------------------------------------
// Main Extraction Function
// ---------------------------------------------------------------------------

/**
 * Extract skills from resume and JD text.
 * LLM-first with deterministic fallback.
 *
 * @param {string} resumeText - parsed resume text
 * @param {string} jdText - parsed JD text
 * @returns {{ resumeSkills: any[], jdSkills: any[], extractionMode: string }}
 */
async function extractSkills(resumeText, jdText) {
  let resumeSkills = []
  let jdSkills = []
  let extractionMode = 'llm'

  // Try LLM extraction
  try {
    const prompt = buildExtractionPrompt(resumeText, jdText)
    
    const parsed = await extractWithLLM(prompt)
    resumeSkills = parsed.resumeSkills
    jdSkills = parsed.jdSkills

    extractionMode = 'llm'
  } catch (llmError) {
    // Enhanced error logging to capture name, message, and cause if available
    const errorDetails = {
      name: llmError.name,
      message: llmError.message,
      cause: llmError.cause ? (llmError.cause.message || llmError.cause) : null,
      provider: (process.env.LLM_PROVIDER || 'openai').toLowerCase()
    }
    console.warn('LLM extraction failed, falling back to deterministic extraction:', JSON.stringify(errorDetails))

    // Deterministic fallback
    try {
      resumeSkills = extractWithFallback(resumeText)
      jdSkills = extractWithFallback(jdText)
      extractionMode = 'fallback'
    } catch (fallbackError) {
      console.error('Fallback extraction also failed:', fallbackError.message)
      throw {
        code: 'LLM_UNAVAILABLE',
        message: 'Skill extraction failed. The AI provider is unavailable and fallback extraction could not recover. Please try again later.'
      }
    }
  }

  // If LLM returned results but they're suspiciously empty, try fallback
  if (extractionMode === 'llm' && resumeSkills.length === 0 && jdSkills.length === 0) {
    console.warn('LLM returned empty results, trying fallback')
    resumeSkills = extractWithFallback(resumeText)
    jdSkills = extractWithFallback(jdText)
    extractionMode = 'fallback'
  }

  return {
    resumeSkills,
    jdSkills,
    extractionMode
  }
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

module.exports = {
  extractSkills,
  // Exposed for testing only
  _validateExtractionSchema: validateExtractionSchema,
  _extractWithFallback: extractWithFallback
}
