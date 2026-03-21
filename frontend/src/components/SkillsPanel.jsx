import { CheckCircle, AlertTriangle } from 'lucide-react'
import { motion } from 'motion/react'

export default function SkillsPanel({ data }) {
  if (!data) return null;

  const {
    candidateSkills = [],
    roleSkills = [],
    confirmedSkills = [],
    weakSkills = [],    // NEW — default empty array for safety
    gapSkills = [],
    meta = {}
  } = data

  // No-gap success state accounts for weak skills
  if (gapSkills.length === 0 && weakSkills.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="bg-emerald-50 border border-emerald-200 rounded-xl p-8 text-center"
      >
        <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
        <h3 className="text-xl font-semibold text-emerald-800 mb-1">
          You're role-ready!
        </h3>
        <p className="text-emerald-700 text-sm">
          No skill gaps detected between your profile and this role's requirements.
        </p>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Coverage summary bar */}
      <div className="bg-white border border-slate-200 border-t-2 border-t-blue-600 rounded-lg p-6 mb-6">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-3">
          <h2 className="text-xl font-semibold text-neutral-900">Skills Overview</h2>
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

            <span className="flex items-center gap-1.5 text-red-700">
              <AlertTriangle className="w-4 h-4" />
              {gapSkills.length} missing
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-700"
              style={{ width: `${meta.coveragePercent || 0}%` }}
            />
          </div>
          <span className="text-sm font-semibold text-blue-600 whitespace-nowrap">
            {meta.coveragePercent || 0}% covered
          </span>
        </div>

        <p className="text-xs text-slate-500 mt-2 font-mono">
          {confirmedSkills.length > 0
            ? `Your background covers ${confirmedSkills.length} of ${roleSkills.length} requirements — the roadmap addresses the remaining ${gapSkills.length + weakSkills.length}.`
            : `The roadmap builds all ${roleSkills.length} required skills from the ground up.`
          }
        </p>

        {meta.extractionMode && (
          <p className="text-xs text-neutral-400 mt-3">
            Skills extracted via{' '}
            <span className={`font-medium ${meta.extractionMode === 'llm' ? 'text-indigo-500' : 'text-amber-600'}`}>
              {meta.extractionMode === 'llm' ? 'AI extraction' : 'fallback keyword matching'}
            </span>
          </p>
        )}
      </div>

      {/* Three-column skill grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Your Skills */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-neutral-700 uppercase tracking-wide mb-3">
            Your Skills
          </h3>
          <div className="flex flex-wrap gap-2">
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
                  className={`px-2.5 py-0.5 rounded-full text-sm font-medium inline-flex items-center gap-1 ${tagClass}`}
                >
                  {icon}
                  {skill.canonicalName}
                </span>
              )
            })}
          </div>
        </div>

        {/* Role Requirements */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-neutral-700 uppercase tracking-wide mb-3">
            Role Requirements
          </h3>
          <div className="flex flex-wrap gap-2">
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
                tagClass = 'bg-red-50 border-red-200 text-red-700'
                icon     = <AlertTriangle className="w-3 h-3" />
              }

              return (
                <span
                  key={skill.skillId}
                  className={`px-2.5 py-0.5 rounded-full text-sm font-medium inline-flex items-center gap-1 ${tagClass}`}
                >
                  {icon}
                  {skill.canonicalName}
                </span>
              )
            })}
          </div>
        </div>

        {/* Gap Breakdown */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-neutral-700 uppercase tracking-wide mb-3">
            Gap Breakdown
          </h3>

          {confirmedSkills.length > 0 && (
            <div className="mb-3">
              <p className="text-xs font-mono font-medium text-emerald-700 mb-1.5 flex items-center gap-1 border-l-2 border-emerald-500 pl-2">
                <CheckCircle className="w-3.5 h-3.5" /> Matched
              </p>
              <div className="flex flex-wrap gap-1.5">
                {confirmedSkills.map(s => (
                  <span key={s.skillId} className="px-2.5 py-0.5 rounded-full text-sm font-medium inline-flex items-center gap-1 bg-emerald-50 border border-emerald-300 text-emerald-800">
                    {s.canonicalName}
                  </span>
                ))}
              </div>
            </div>
          )}

          {weakSkills.length > 0 && (
            <div className="mb-3">
              <p className="text-xs font-mono font-medium text-orange-700 mb-1.5 flex items-center gap-1 border-l-2 border-orange-500 pl-2">
                <AlertTriangle className="w-3.5 h-3.5" /> Weak
              </p>
              <div className="flex flex-wrap gap-1.5">
                {weakSkills.map(s => (
                  <span key={s.skillId} className="px-2.5 py-0.5 rounded-md text-sm font-medium inline-flex items-center gap-1 bg-orange-50 border border-orange-300 text-orange-800">
                    {s.canonicalName}
                  </span>
                ))}
              </div>
            </div>
          )}

          {gapSkills.length > 0 && (
            <div>
              <p className="text-xs font-mono font-medium text-red-700 mb-1.5 flex items-center gap-1 border-l-2 border-red-500 pl-2">
                <AlertTriangle className="w-3.5 h-3.5" /> Missing
              </p>
              <div className="flex flex-wrap gap-1.5">
                {gapSkills.map(s => (
                  <span key={s.skillId} className="px-2.5 py-0.5 rounded-md text-sm font-medium inline-flex items-center gap-1 bg-red-50 border border-red-200 text-red-700">
                    {s.canonicalName}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Unrecognized skills footnote */}
      {(meta.unrecognizedCandidateSkills?.length > 0 || meta.unrecognizedRoleSkills?.length > 0) && (
        <p className="text-xs text-neutral-400 mt-4">
          Unrecognized skills skipped: {[...meta.unrecognizedCandidateSkills || [], ...meta.unrecognizedRoleSkills || []].join(', ')}
        </p>
      )}
    </motion.div>
  )
}
