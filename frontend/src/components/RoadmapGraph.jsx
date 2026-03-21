import { ArrowRight } from 'lucide-react'

const DOMAIN_COLORS = {
  frontend:     { bg: 'bg-indigo-50',  border: 'border-indigo-300', text: 'text-indigo-700',  dot: 'bg-indigo-500'  },
  backend:      { bg: 'bg-violet-50',  border: 'border-violet-300', text: 'text-violet-700',  dot: 'bg-violet-500'  },
  data:         { bg: 'bg-cyan-50',    border: 'border-cyan-300',   text: 'text-cyan-700',    dot: 'bg-cyan-500'    },
  devops:       { bg: 'bg-orange-50',  border: 'border-orange-300', text: 'text-orange-700',  dot: 'bg-orange-500'  },
  operations:   { bg: 'bg-emerald-50', border: 'border-emerald-300',text: 'text-emerald-700', dot: 'bg-emerald-500' },
  'soft-skills':{ bg: 'bg-pink-50',    border: 'border-pink-300',   text: 'text-pink-700',    dot: 'bg-pink-500'    }
}

const LEVEL_LABELS = {
  beginner:     '○ Beginner',
  intermediate: '◑ Intermediate',
  advanced:     '● Advanced'
}

function buildChains(roadmap) {
  const placed = new Set()
  const chains = []

  function getNext(course) {
    if (!course.isPrerequisiteFor || course.isPrerequisiteFor.length === 0) return null
    return roadmap.find(c => c.title === course.isPrerequisiteFor[0]) || null
  }

  for (const course of roadmap) {
    if (placed.has(course.courseId)) continue
    const isTarget = roadmap.some(other =>
      other.courseId !== course.courseId &&
      (other.isPrerequisiteFor || []).includes(course.title)
    )
    if (isTarget) continue

    const chain = []
    let current = course
    while (current && !placed.has(current.courseId)) {
      chain.push(current)
      placed.add(current.courseId)
      current = getNext(current)
    }
    if (chain.length > 0) chains.push(chain)
  }

  for (const course of roadmap) {
    if (!placed.has(course.courseId)) {
      chains.push([course])
      placed.add(course.courseId)
    }
  }

  return chains
}

export default function RoadmapGraph({ roadmap }) {
  if (!roadmap || roadmap.length === 0) return null

  const chains = buildChains(roadmap)

  // Don't render if every chain is length 1 (no prerequisites at all)
  const hasAnyChain = chains.some(c => c.length > 1)
  if (!hasAnyChain) return null

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 mb-6">

      {/* Header */}
      <div className="flex items-center gap-2 mb-5">
        <h3 className="text-base font-semibold text-slate-800 tracking-tight">
          Learning Dependency Graph
        </h3>
        <span className="text-xs text-slate-400 font-mono font-normal">
          — prerequisites must be completed left to right
        </span>
      </div>

      {/* Chains */}
      <div className="space-y-4">
        {chains.map((chain, chainIdx) => (
          <div key={chainIdx} className="flex items-center gap-2 flex-wrap">

            {chain.map((course, nodeIdx) => {
              const colors = DOMAIN_COLORS[course.domain] || DOMAIN_COLORS['backend']

              return (
                <div key={course.courseId} className="flex items-center gap-2">

                  {/* Node box */}
                  <div className={`
                    ${colors.bg} ${colors.border} ${colors.text}
                    border rounded-md px-3 py-2
                    min-w-0 max-w-56
                    flex flex-col gap-1
                    cursor-default
                    hover:shadow-sm transition-shadow duration-150
                  `}>
                    {/* Domain dot + name */}
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${colors.dot}`} />
                      <span className="text-xs font-semibold leading-tight">
                        {course.title}
                      </span>
                    </div>

                    {/* Level + domain */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs opacity-70">
                        {LEVEL_LABELS[course.level] || course.level}
                      </span>
                      <span className={`
                        text-xs px-1.5 py-0.5 rounded font-medium opacity-80
                        ${colors.bg} ${colors.text}
                      `}>
                        {course.domain}
                      </span>
                    </div>
                  </div>

                  {/* Arrow — only between nodes, not after last */}
                  {nodeIdx < chain.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  )}

                </div>
              )
            })}

            {/* Standalone badge for single-node chains */}
            {chain.length === 1 && (
              <span className="text-xs text-slate-400 italic ml-1 font-mono">
                no prerequisites
              </span>
            )}

          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-5 pt-4 border-t border-slate-200">
        {Object.entries(DOMAIN_COLORS).map(([domain, colors]) => {
          const hasThisDomain = roadmap.some(c => c.domain === domain)
          if (!hasThisDomain) return null
          return (
            <div key={domain} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${colors.dot}`} />
              <span className="text-xs text-slate-500 capitalize">
                {domain.replace('-', ' ')}
              </span>
            </div>
          )
        })}
        <div className="flex items-center gap-1.5 ml-auto">
          <ArrowRight className="w-3 h-3 text-slate-400" />
          <span className="text-xs text-slate-400 font-mono">prerequisite of</span>
        </div>
      </div>

    </div>
  )
}
