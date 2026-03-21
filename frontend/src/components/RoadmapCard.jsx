import { Clock, Link } from 'lucide-react'
import { motion } from 'motion/react'

const levelClasses = {
  beginner: 'bg-slate-100 text-slate-600',
  intermediate: 'bg-blue-50 text-blue-700',
  advanced: 'bg-slate-900 text-white'
}

const domainColors = {
  frontend:      'bg-indigo-100 text-indigo-700',
  backend:       'bg-violet-100 text-violet-700',
  data:          'bg-cyan-100   text-cyan-700',
  devops:        'bg-orange-100 text-orange-700',
  operations:    'bg-emerald-100 text-emerald-700',
  'soft-skills': 'bg-pink-100   text-pink-700'
}

export default function RoadmapCard({ course, index }) {
  const isDirectGap = course.isDirectGap;
  const gapType = course.isPrerequisiteFor?.length > 0 && !isDirectGap
    ? { label: 'Gap: Prerequisite', class: 'bg-violet-50 text-violet-700 border-violet-200' }
    : course.isWeakSkill
    ? { label: 'Gap: Weak',         class: 'bg-orange-50 text-orange-700 border-orange-200' }
    : { label: 'Gap: Missing',      class: 'bg-amber-50  text-amber-700  border-amber-200'  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.08, ease: 'easeOut' }}
      className="bg-white border border-slate-200 rounded-lg p-6 hover:border-l-4 hover:border-l-blue-600 transition-all duration-150 flex gap-5"
    >
      <div className="flex-shrink-0">
        <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-bold">
          {index + 1}
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
          <h3 className="text-lg font-semibold text-neutral-900">
            {course.title}
          </h3>

          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${levelClasses[course.level] || ''}`}>
              {course.level}
            </span>
            <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize
                  ${domainColors[course.domain] || 'bg-neutral-100 text-neutral-600'}`}>
              {course.domain?.replace('-', ' ')}
            </span>
            <span className="text-xs text-neutral-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {course.durationHours}h
            </span>
          </div>
        </div>

        {course.description && (
          <p className="text-sm text-neutral-600 mb-3">
            {course.description}
          </p>
        )}

        {!!course.skillsAddressed?.length && (
          <div className="flex items-center gap-2 flex-wrap mb-4">
            <span className="text-xs text-slate-400 font-mono font-medium uppercase tracking-wide">
              Covers:
            </span>
            {course.skillsAddressed.map((skill) => (
              <span
                key={typeof skill === 'string' ? skill : skill.skillId}
                className="px-2.5 py-0.5 rounded-full text-sm font-medium inline-flex items-center border bg-amber-50 border-amber-300 text-amber-800"
              >
                {typeof skill === 'string' ? skill : skill.canonicalName}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 bg-slate-900 rounded-md px-4 py-3 border border-slate-800">
          <div className="mb-2">
            <span className={`text-xs font-mono font-medium px-2 py-0.5 rounded border ${gapType.class}`}>
              {gapType.label}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-500 uppercase
                        tracking-widest mb-1.5 font-sans">
            Why this course
          </p>
          <p className="text-sm text-slate-300 font-mono leading-relaxed">
            {course.reasoning}
          </p>
        </div>

        <div className="flex items-center gap-1.5 mt-3">
          <svg className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0"
               fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd" />
          </svg>
          <span className="text-xs text-emerald-600 font-medium">
            Verified catalog course
          </span>
          <span className="text-xs text-neutral-400 ml-auto">
            {course.provider || 'Internal'}
          </span>
        </div>

        {!!course.isPrerequisiteFor?.length && (
          <p className="text-xs text-neutral-400 mt-3 flex items-center gap-1">
            <Link className="w-3 h-3" />
            Required for:
            <span className="text-neutral-500 font-medium">
              {course.isPrerequisiteFor.join(', ')}
            </span>
          </p>
        )}
      </div>
    </motion.div>
  )
}
