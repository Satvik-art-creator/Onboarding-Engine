import { Clock, TrendingDown, BookOpen, Zap } from 'lucide-react'

export default function MetricsBar({ meta }) {

  // Don't render if we have no meaningful data
  if (!meta || meta.roadmapLength === 0) return null

  const metrics = [
    {
      icon:  Clock,
      value: meta.totalRoadmapDurationHours + 'h',
      label: 'Roadmap Duration',
      sub:   'time to close your gap',
      color: 'text-indigo-600',
      bg:    'bg-indigo-50',
      border:'border-indigo-200'
    },
    {
      icon:  TrendingDown,
      value: meta.hoursSaved + 'h',
      label: 'Hours Saved',
      sub:   'vs full ' + meta.fullCurriculumHours + 'h curriculum',
      color: 'text-emerald-600',
      bg:    'bg-emerald-50',
      border:'border-emerald-200'
    },
    {
      icon:  Zap,
      value: meta.redundancyReduction + '%',
      label: 'Redundancy Reduced',
      sub:   'of curriculum skipped — already known',
      color: 'text-amber-600',
      bg:    'bg-amber-50',
      border:'border-amber-200'
    },
    {
      icon:  BookOpen,
      value: meta.roadmapLength,
      label: meta.roadmapLength === 1 ? 'Course' : 'Courses',
      sub:   'in your personalized path',
      color: 'text-violet-600',
      bg:    'bg-violet-50',
      border:'border-violet-200'
    }
  ]

  return (
    <div className="bg-slate-900 rounded-lg p-5 my-6
                    grid grid-cols-2 lg:grid-cols-4 gap-px
                    border border-slate-800 overflow-hidden">
      {metrics.map((m, i) => (
        <div
          key={i}
          className="bg-slate-800 p-4 flex flex-col gap-1"
        >
          <div className="flex items-center gap-1.5">
            <m.icon className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-medium text-slate-400 uppercase tracking-widest">
              {m.label}
            </span>
          </div>
          <p className="text-3xl font-bold text-white tabular-nums">
            {m.value}
          </p>
          <p className="text-xs text-slate-500">
            {m.sub}
          </p>
        </div>
      ))}
      
      {/* Context sentence repositioned to use slate colors */}
      {meta.roadmapLength > 0 && (
        <div className="col-span-full mt-3 pt-3 border-t border-slate-800">
          <p className="text-xs text-slate-500 text-center">
            A standard onboarding curriculum for this role spans{' '}
            <span className="font-semibold text-slate-300">
              {meta.fullCurriculumHours} hours
            </span>
            . Your personalized path takes{' '}
            <span className="font-semibold text-blue-400">
              {meta.totalRoadmapDurationHours} hours
            </span>
            {' '}— saving you{' '}
            <span className="font-semibold text-emerald-400">
              {meta.hoursSaved} hours
            </span>
            {' '}by skipping what you already know.
          </p>
        </div>
      )}
    </div>
  )
}
