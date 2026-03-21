/**
 * rateLimiter.js
 *
 * Rate limiter for POST /api/analyze.
 * 10 requests per 15 minutes per IP.
 * Returns standard error envelope on 429.
 */

const rateLimit = require('express-rate-limit')

const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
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

module.exports = { analyzeLimiter }
