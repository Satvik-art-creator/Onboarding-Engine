const mongoose = require('mongoose')

const AnalysisResultSchema = new mongoose.Schema({
  sessionId:       { type: String, required: true, unique: true },
  candidateSkills: { type: Array,  default: [] },
  roleSkills:      { type: Array,  default: [] },
  confirmedSkills: { type: Array,  default: [] },
  weakSkills:      { type: Array,  default: [] },
  gapSkills:       { type: Array,  default: [] },
  uncoveredGaps:   { type: Array,  default: [] },
  roadmap:         { type: Array,  default: [] },
  meta:            { type: Object, default: {} },
  createdAt:       { type: Date,   default: Date.now },
  expiresAt:       { type: Date,   default: () => new Date(Date.now() + 24*60*60*1000) }
})

AnalysisResultSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

module.exports = mongoose.model('AnalysisResult', AnalysisResultSchema)
