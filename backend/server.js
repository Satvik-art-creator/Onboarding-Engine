/**
 * server.js
 *
 * Express server for the AI-Adaptive Onboarding Engine.
 *
 * Middleware order (from BACKEND_STRUCTURE.md):
 *   morgan → helmet → cors → express.json() → routes → global error handler
 *
 * Startup:
 *   1. Initialize catalog data source
 *   2. Start listening
 */

require('dotenv').config()

const express = require('express')
const helmet = require('helmet')
const cors = require('cors')
const morgan = require('morgan')

const catalogService = require('./services/catalogService')
const analyzeRouter = require('./routes/analyze')

const app = express()

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
app.use(helmet())
app.use(cors({ origin: process.env.CORS_ORIGIN, methods: ['GET', 'POST'] }))
app.use(express.json())

// ---------------------------------------------------------------------------
// Health Route
// ---------------------------------------------------------------------------

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    data: {
      api: 'up',
      catalog: 'loaded',
      persistence: process.env.ENABLE_SESSION_PERSISTENCE === 'true' ? 'enabled' : 'disabled',
      timestamp: new Date().toISOString()
    },
    error: null,
    warnings: []
  })
})

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

app.use('/api', analyzeRouter)

// ---------------------------------------------------------------------------
// Global Error Handler
// ---------------------------------------------------------------------------

const STATUS_MAP = {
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
  CATALOG_CYCLE_ERROR: 500,
  LLM_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500
}

app.use((err, req, res, next) => {
  const code = err.code || 'INTERNAL_ERROR'
  const status = STATUS_MAP[code] || 500
  const message = err.message || 'An unexpected error occurred.'

  // Log server errors, not client errors
  if (status >= 500) {
    console.error(`[ERROR] ${code}:`, err)
  } else {
    console.warn(`[WARN] ${code}: ${message}`)
  }

  res.status(status).json({
    success: false,
    status: 'ERROR',
    data: null,
    error: { code, message },
    warnings: []
  })
})

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

const PORT = process.env.PORT || 5000

async function start() {
  try {
    // Initialize catalog before accepting requests
    await catalogService.initializeDataSource()

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)
      console.log(`LLM Provider: ${process.env.LLM_PROVIDER || 'openai'} (Model: ${process.env.LLM_PROVIDER === 'groq' ? process.env.GROQ_MODEL : process.env.OPENAI_MODEL})`)
    })
  } catch (err) {
    console.error('Failed to start server:', err)
    process.exit(1)
  }
}

start()
