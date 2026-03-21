# Prerequisite Chain Visualization Spec
## New Component: RoadmapGraph.jsx

- **Placement**: Between MetricsBar and RoadmapView (above the roadmap cards)
- **Purpose**: Visually proves the graph-based algorithm to judges
- **Style**: Node boxes connected by arrows, color-coded by domain, chains on separate rows
- **File**: frontend/src/components/RoadmapGraph.jsx
- **Files changed**: RoadmapGraph.jsx (new), App.jsx (one import + one usage line)

---

## What It Shows

Takes the ordered roadmap array and reconstructs the dependency chains
visually. Each chain is a row of boxes connected by arrows. Independent
chains (no shared prerequisites) appear on separate rows.

Example with 5 courses:
```
Chain 1:  [Linux & Shell] ──▶ [Docker Essentials] ──▶ [CI/CD Pipelines]
Chain 2:  [SQL Fundamentals] ──▶ [PostgreSQL & DB Design]
```

---

## Domain Color Map

Use these exact Tailwind classes per domain:

```javascript
const DOMAIN_COLORS = {
  frontend:    { bg: 'bg-indigo-50',  border: 'border-indigo-300', text: 'text-indigo-700',  dot: 'bg-indigo-400'  },
  backend:     { bg: 'bg-violet-50',  border: 'border-violet-300', text: 'text-violet-700',  dot: 'bg-violet-400'  },
  data:        { bg: 'bg-cyan-50',    border: 'border-cyan-300',   text: 'text-cyan-700',    dot: 'bg-cyan-400'    },
  devops:      { bg: 'bg-orange-50',  border: 'border-orange-300', text: 'text-orange-700',  dot: 'bg-orange-400'  },
  operations:  { bg: 'bg-emerald-50', border: 'border-emerald-300',text: 'text-emerald-700', dot: 'bg-emerald-400' },
  'soft-skills':{ bg: 'bg-pink-50',   border: 'border-pink-300',   text: 'text-pink-700',    dot: 'bg-pink-400'    }
}
```

---

## Algorithm to Build Chains from Roadmap Array

The roadmap array already comes ordered from the backend (topological sort).
We need to reconstruct which courses are prerequisites of which for display.

```javascript
function buildChains(roadmap) {
  // roadmap is the array of course objects from the API response
  // each course has: courseId, title, level, domain, isPrerequisiteFor[]

  const chains = []
  const placed = new Set()

  // Find root nodes — courses that are NOT prerequisites of anyone else
  // i.e., courses where no other course in the roadmap lists them as prereq
  const allPrereqsOf = new Set(
    roadmap.flatMap(c => c.isPrerequisiteFor || [])
  )

  // Build a lookup: courseId → course object
  const courseMap = {}
  roadmap.forEach(c => courseMap[c.courseId] = c)

  // Build forward links: courseId → courseId it's prereq for
  // isPrerequisiteFor contains TITLES not IDs — find by title match
  function getNextInChain(course) {
    if (!course.isPrerequisiteFor || course.isPrerequisiteFor.length === 0) return null
    // Find the course in roadmap whose title matches isPrerequisiteFor[0]
    return roadmap.find(c => c.title === course.isPrerequisiteFor[0]) || null
  }

  // Walk each chain starting from courses that have no predecessor in roadmap
  for (const course of roadmap) {
    if (placed.has(course.courseId)) continue

    // Check if this course is a target of any other course's isPrerequisiteFor
    const isTargetOfAnother = roadmap.some(other =>
      other.courseId !== course.courseId &&
      (other.isPrerequisiteFor || []).includes(course.title)
    )

    if (isTargetOfAnother) continue // not a chain starter

    // Walk forward from this course
    const chain = []
    let current = course
    while (current && !placed.has(current.courseId)) {
      chain.push(current)
      placed.add(current.courseId)
      current = getNextInChain(current)
    }

    if (chain.length > 0) chains.push(chain)
  }

  // Add any remaining courses that weren't placed (standalone, no prereqs)
  for (const course of roadmap) {
    if (!placed.has(course.courseId)) {
      chains.push([course])
      placed.add(course.courseId)
    }
  }

  return chains
}
```

---

## Component JSX

```jsx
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
    <div className="bg-white border border-neutral-200 rounded-xl p-6 mb-6">

      {/* Header */}
      <div className="flex items-center gap-2 mb-5">
        <h3 className="text-base font-semibold text-neutral-800">
          Learning Dependency Graph
        </h3>
        <span className="text-xs text-neutral-400 font-normal">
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
                    border rounded-lg px-3 py-2
                    min-w-0 max-w-48
                    flex flex-col gap-1
                    cursor-default
                    hover:shadow-sm transition-shadow duration-150
                  `}>
                    {/* Domain dot + name */}
                    <div className="flex items-center gap-1.5">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${colors.dot}`} />
                      <span className="text-xs font-semibold truncate">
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
                    <ArrowRight className="w-4 h-4 text-neutral-400 flex-shrink-0" />
                  )}

                </div>
              )
            })}

            {/* Standalone badge for single-node chains */}
            {chain.length === 1 && (
              <span className="text-xs text-neutral-400 italic ml-1">
                no prerequisites
              </span>
            )}

          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-5 pt-4 border-t border-neutral-100">
        {Object.entries(DOMAIN_COLORS).map(([domain, colors]) => {
          const hasThisDomain = roadmap.some(c => c.domain === domain)
          if (!hasThisDomain) return null
          return (
            <div key={domain} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${colors.dot}`} />
              <span className="text-xs text-neutral-500 capitalize">
                {domain.replace('-', ' ')}
              </span>
            </div>
          )
        })}
        <div className="flex items-center gap-1.5 ml-auto">
          <ArrowRight className="w-3 h-3 text-neutral-400" />
          <span className="text-xs text-neutral-400">prerequisite of</span>
        </div>
      </div>

    </div>
  )
}
```

---

## App.jsx Changes

```jsx
// Add import at top:
import RoadmapGraph from './components/RoadmapGraph'

// In results render block, add between MetricsBar and RoadmapView:
{appState === 'results' && (
  <>
    <SkillsPanel data={analysisData} />
    <MetricsBar meta={analysisData.meta} />
    <RoadmapGraph roadmap={analysisData.roadmap} />   {/* ← ADD THIS */}
    <div className="mt-8">
      <RoadmapView
        roadmap={analysisData.roadmap}
        meta={analysisData.meta}
        uncoveredGaps={analysisData.uncoveredGaps}
      />
    </div>
    ...
  </>
)}
```

---

## What It Looks Like for Each Demo Scenario

### Scenario 2 (Significant Gaps — main demo):
```
Chain 1: [Linux & Shell ──▶ Docker Essentials ──▶ CI/CD Pipelines]
          orange/devops     orange/devops          orange/devops

Chain 2: [SQL Fundamentals ──▶ PostgreSQL & DB Design]
          violet/backend       violet/backend

Chain 3: [Python Fundamentals]   no prerequisites
          violet/backend
```

### Scenario 4 (Warehouse Supervisor):
```
Chain 1: [Communication Essentials ──▶ Leadership & Team Mgmt]
          pink/soft-skills              pink/soft-skills

Chain 2: [Health Safety & Compliance]   no prerequisites
          emerald/operations

Chain 3: [Warehouse Operations]         no prerequisites
          emerald/operations
```
All emerald and pink — zero orange/violet/cyan.
This is your cross-domain proof made visual.

---

```
