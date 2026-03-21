# Track B — Frontend Metrics Specification
# One new component: MetricsBar.jsx
# One change to App.jsx render
# Zero changes to existing components

# ═══════════════════════════════════════════════════════════
# FILE: frontend/src/components/MetricsBar.jsx
# Slot it between SkillsPanel and RoadmapView in App.jsx
# ═══════════════════════════════════════════════════════════

import { Clock, TrendingDown, BookOpen, Zap } from 'lucide-react'

export default function MetricsBar({ meta }) {

  # Don't render if we have no meaningful data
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
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-6">
      {metrics.map((m, i) => (
        <div
          key={i}
          className={`${m.bg} ${m.border} border rounded-xl p-4
                      flex flex-col gap-2`}
        >
          <div className={`${m.color} flex items-center gap-2`}>
            <m.icon className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              {m.label}
            </span>
          </div>
          <p className={`text-3xl font-bold ${m.color}`}>
            {m.value}
          </p>
          <p className="text-xs text-neutral-500">
            {m.sub}
          </p>
        </div>
      ))}
    </div>
  )
}


# ═══════════════════════════════════════════════════════════
# CHANGE: App.jsx results render block
# Add MetricsBar between SkillsPanel and RoadmapView
# ═══════════════════════════════════════════════════════════

# Add import at top:
import MetricsBar from './components/MetricsBar'

# Updated results block (only the results state shown):
{appState === 'results' && (
  <>
    <SkillsPanel data={analysisData} />

    <MetricsBar meta={analysisData.meta} />        {/* ← ADD THIS LINE */}

    <div className="mt-8">
      <RoadmapView
        roadmap={analysisData.roadmap}
        meta={analysisData.meta}
        uncoveredGaps={analysisData.uncoveredGaps}
      />
    </div>
    <div className="mt-8 text-center">
      <button
        onClick={handleReset}
        className="px-6 py-2.5 bg-neutral-200 hover:bg-neutral-300
                   text-neutral-700 font-medium rounded-lg
                   transition-colors duration-200"
      >
        Analyze Another Profile
      </button>
    </div>
  </>
)}


# ═══════════════════════════════════════════════════════════
# WHAT THE METRICS LOOK LIKE FOR EACH DEMO SCENARIO
# (calculated from your actual 61-course catalog)
#
# fullCurriculumHours = sum all 61 course durations
# Run this to get the exact number before your demo:
# node -e "
#   const c = require('./data/courses.seed.json');
#   console.log('Full curriculum:', c.reduce((s,x)=>s+x.durationHours,0)+'h');
# "
# ═══════════════════════════════════════════════════════════

# Scenario 1 — Strong Match (100% coverage, NO_GAP)
#   roadmapLength:             0
#   totalRoadmapDurationHours: 0h
#   hoursSaved:                ~full curriculum hours (e.g. 508h)
#   redundancyReduction:       100%
#   MetricsBar:                NOT rendered (roadmapLength === 0)
#   → SkillsPanel shows "You're role-ready!" state instead

# Scenario 2 — Significant Gaps (42% coverage, 6 courses, 48h)
#   roadmapLength:             6
#   totalRoadmapDurationHours: 48h
#   hoursSaved:                ~460h
#   redundancyReduction:       42%
#   MetricsBar:                RENDERED — 4 metric cards visible
#   → Judge sees: "48h roadmap vs 508h full curriculum — 460h saved"

# Scenario 3 — Uncovered Gaps (67% coverage, 2 courses)
#   roadmapLength:             2
#   totalRoadmapDurationHours: ~15h
#   hoursSaved:                ~493h
#   redundancyReduction:       67%
#   MetricsBar:                RENDERED
#   → Judge sees uncovered gap notice + still meaningful savings


# ═══════════════════════════════════════════════════════════
# LUCIDE ICONS NEEDED (add to existing import in MetricsBar)
# ═══════════════════════════════════════════════════════════
# Clock        — already imported in RoadmapCard, re-import in MetricsBar
# TrendingDown — new, not currently used anywhere
# BookOpen     — new, not currently used anywhere
# Zap          — new, not currently used anywhere
# All four are available in lucide-react@0.383.0


# ═══════════════════════════════════════════════════════════
# WHAT TO TELL ANTIGRAVITY
# Use this exact prompt when building this feature:
# ═══════════════════════════════════════════════════════════

# "Here is my metrics spec. Make three changes:
#
# 1. In catalogService.js — add getAllActiveCourses() function
#    returning Course.find({ isActive: true }).lean()
#    Export it alongside existing functions.
#
# 2. In adaptivePathingService.js — inside runAnalysis():
#    a. Call getAllActiveCourses() right after getTaxonomy()
#    b. Compute fullCurriculumHours, hoursSaved, redundancyReduction
#    c. Add all three to the returned meta object
#    d. Also add them to the NO_GAP_FOUND early return
#    Follow the exact formulas in the spec.
#
# 3. Create MetricsBar.jsx using the exact JSX in this spec.
#    Add it to App.jsx between SkillsPanel and RoadmapView.
#    Only render when meta.roadmapLength > 0.
#
# Do not change any other file. Do not rename existing meta fields."
