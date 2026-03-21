import { Info } from 'lucide-react'
import RoadmapCard from './RoadmapCard'

export default function RoadmapView({ roadmap, meta, uncoveredGaps }) {
  if (!roadmap || roadmap.length === 0) return null

  return (
    <div>
      <div className="flex items-start justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-neutral-900">
            Your Personalized Roadmap
          </h2>
          <p className="text-sm text-neutral-500 mt-1">
            {meta.roadmapLength} course{meta.roadmapLength !== 1 ? 's' : ''} · ~{meta.totalRoadmapDurationHours} hours total
          </p>
        </div>
      </div>

      {meta.isTruncated && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-700 mb-6 flex items-start gap-2">
          <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>
            The roadmap was shortened to keep the highest-priority learning path visible first.
          </span>
        </div>
      )}

      <div className="space-y-4">
        {roadmap.map((course, index) => (
          <RoadmapCard key={course.courseId} course={course} index={index} />
        ))}
      </div>

      <div className="mt-8 border border-slate-200 rounded-lg p-5 bg-slate-50">
        <p className="text-xs font-mono font-semibold text-slate-500 uppercase
                      tracking-widest mb-3">
          How this roadmap was generated
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              icon: '⬡',
              title: 'Deterministic Engine',
              desc: 'Same resume + same JD always produces the same roadmap. No randomness.'
            },
            {
              icon: '⊘',
              title: 'Zero Hallucinations',
              desc: 'Every course exists in the verified catalog. Nothing is invented or inferred.'
            },
            {
              icon: '↳',
              title: 'Prerequisite-Aware',
              desc: "Foundation courses are automatically included when your gaps require them."
            },
            {
              icon: '◎',
              title: 'Catalog-Grounded',
              desc: 'Recommendations are locked to a fixed course catalog — no free-form AI generation.'
            }
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="text-slate-400 font-mono text-base mt-0.5 flex-shrink-0">
                {item.icon}
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-700">{item.title}</p>
                <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {uncoveredGaps?.length > 0 && (
        <div className="mt-6 p-4 bg-neutral-50 border border-neutral-200 rounded-lg text-sm text-neutral-500">
          <span className="font-medium text-neutral-700">Catalog limitation:</span>{' '}
          no mapped course currently exists for {uncoveredGaps.join(', ')}.
        </div>
      )}
    </div>
  )
}
