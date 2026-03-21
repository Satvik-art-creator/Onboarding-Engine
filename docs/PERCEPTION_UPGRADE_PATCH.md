# Perception Upgrade Patch — Adaptive Onboarding Engine
## Version 2.0 — Strengthened for Implementation

---

## Objective

Transform every system output from:
> "This course is recommended because X is required by the role and was not found in your resume."

To:
> "Your resume shows 3 years of React experience but no exposure to TypeScript — the role expects type-safe development across the entire frontend codebase. This course bridges that specific gap."

Every output must answer one question:
**"Why THIS roadmap for THIS specific user — not for anyone else?"**

---

## Core Principle

If a reasoning string could apply to ANY candidate for this role → it has FAILED.
If a reasoning string could only apply to THIS candidate's specific resume → it has PASSED.

---

## 1. Reasoning Templates — All 4 Cases

Your app produces 4 types of roadmap items. Each needs its own template.
These replace the existing template strings in `adaptivePathingService.js → generateReasoningTrace()`.

---

### Case 1: MISSING Skill (candidate has zero exposure)

**Structure**: [What's absent from resume] + [What role needs it for] + [Consequence of skipping]

**Template**:
```
Your profile shows no experience with {canonicalName}.
The role depends on it for {roleContext}.
This course builds that foundation from scratch.
```

**Examples**:
```
"Your profile shows no experience with Kubernetes.
 The role depends on it for managing containerized services at scale.
 This course builds that foundation from scratch."

"Your profile shows no experience with SQL.
 The role depends on it for querying and managing relational databases.
 This course builds that foundation from scratch."
```

**roleContext per skill** — hardcode these in a lookup map:
```javascript
const SKILL_ROLE_CONTEXT = {
  'kubernetes':       'managing containerized services at scale',
  'docker':           'packaging and deploying applications consistently',
  'cicd':             'automating build, test, and deployment pipelines',
  'postgresql':       'querying and managing relational databases',
  'python':           'building backend services and automation scripts',
  'sql':              'querying and managing relational databases',
  'linux':            'server administration and DevOps workflows',
  'aws':              'hosting and scaling cloud infrastructure',
  'terraform':        'provisioning and managing infrastructure as code',
  'react':            'building component-driven user interfaces',
  'typescript':       'writing type-safe, scalable frontend code',
  'system-design':    'architecting distributed systems and services',
  'microservices':    'decomposing and scaling backend services',
  'authentication':   'securing APIs and managing user identity',
  'unit-testing':     'verifying code correctness and preventing regressions',
  'agile':            'running iterative, collaborative development cycles',
  'docker':           'containerizing applications for consistent deployment',
  'data-analysis':    'turning raw data into actionable business insights',
  'machine-learning': 'building predictive models and intelligent features',
  'power-bi':         'creating business intelligence dashboards and reports',
  'tableau':          'visualizing data for stakeholder communication',
  'warehouse-ops':    'managing day-to-day warehouse and distribution operations',
  'health-safety':    'ensuring regulatory compliance and worker safety',
  'team-leadership':  'managing and developing operational staff',
  'recruitment':      'sourcing, screening, and hiring candidates',
  'employee-relations': 'managing HR compliance and staff wellbeing',
  'supply-chain':     'coordinating procurement, logistics, and inventory flow'
}

// Fallback for skills not in the map:
// "supporting core role responsibilities"
```

---

### Case 2: WEAK Skill (candidate has exposure but insufficient depth)

**Structure**: [Evidence from resume — the actual phrase] + [What the role actually needs] + [What this course closes]

**Template** (when evidence string is present):
```
Your resume mentions {evidence} — the role expects {roleContext}
at a production level. This course closes the depth gap.
```

**Template** (when evidence string is empty — fallback):
```
Your profile suggests limited hands-on experience with {canonicalName}.
The role expects {roleContext} in production environments.
This course bridges the gap between exposure and role-level proficiency.
```

**Examples**:
```
"Your resume mentions 'familiar with Docker' — the role expects
 packaging and deploying applications consistently at a production level.
 This course closes the depth gap."

"Your resume mentions 'some experience with PostgreSQL' — the role expects
 querying and managing relational databases at a production level.
 This course closes the depth gap."

"Your resume mentions 'working knowledge of CI/CD' — the role expects
 automating build, test, and deployment pipelines at a production level.
 This course closes the depth gap."
```

---

### Case 3: PREREQUISITE-DRIVEN (pulled in because another course needs it)

**Structure**: [Why this comes first] + [What it unlocks] + [The dependency logic]

**Template**:
```
{course.title} comes before {dependentCourse.title} because
{dependentCourse.title} assumes {canonicalName} knowledge.
Since {canonicalName} isn't confirmed in your profile,
this foundation is included first.
```

**Examples**:
```
"Linux & Shell Fundamentals comes before Docker Essentials because
 Docker Essentials assumes Linux knowledge.
 Since Linux isn't confirmed in your profile,
 this foundation is included first."

"SQL Fundamentals comes before PostgreSQL & Database Design because
 PostgreSQL & Database Design assumes SQL knowledge.
 Since SQL isn't confirmed in your profile,
 this foundation is included first."

"Python Fundamentals comes before Django Web Development because
 Django Web Development assumes Python knowledge.
 Since Python isn't confirmed in your profile,
 this foundation is included first."
```

---

### Case 4: MULTI-SKILL Course (course covers more than one gap skill)

**Template**:
```
This course addresses {n} gaps in your profile simultaneously:
{skill1} and {skill2} are both required by the role
and neither appears in your resume.
```

**Example**:
```
"This course addresses 2 gaps in your profile simultaneously:
 Monitoring & Observability and Networking are both required by the role
 and neither appears in your resume."
```

---

## 2. Gap Labels — Align With App's Real Data Structure

Your app produces 3 distinct gap types. Each must be labeled visibly in the UI.
Add a small badge on each roadmap card indicating WHY it was included.

```
Gap: Missing       → candidate has zero exposure
                     amber badge: bg-amber-50 text-amber-700 border-amber-200

Gap: Weak          → candidate has exposure, needs deepening
                     orange badge: bg-orange-50 text-orange-700 border-orange-200

Gap: Prerequisite  → pulled in to support another gap course
                     violet badge: bg-violet-50 text-violet-700 border-violet-200
```

**Implementation in RoadmapCard.jsx** — add this above the reasoning block:

```jsx
// Determine gap type
const gapType = course.isPrerequisiteFor?.length > 0 && !isDirectGap
  ? { label: 'Gap: Prerequisite', class: 'bg-violet-50 text-violet-700 border-violet-200' }
  : course.isWeakSkill
  ? { label: 'Gap: Weak',         class: 'bg-orange-50 text-orange-700 border-orange-200' }
  : { label: 'Gap: Missing',      class: 'bg-amber-50  text-amber-700  border-amber-200'  }

// Render:
<span className={`text-xs font-mono font-medium px-2 py-0.5
                  rounded border ${gapType.class}`}>
  {gapType.label}
</span>
```

**Backend addition needed** — in `generateReasoningTrace()`, add `isWeakSkill` boolean
and `isDirectGap` boolean to each roadmap item:
```javascript
{
  ...existingFields,
  isWeakSkill:  weakSkillIds.includes(skillId),
  isDirectGap:  Object.values(gapCourseMap).includes(course.courseId)
}
```

---

## 3. Trust Block — "How This Was Built"

**Placement**: Bottom of RoadmapView, after all cards, above "Analyze Another Profile" button.
**Purpose**: Directly answers judges' "how do you prevent hallucinations?" question — on screen.

```jsx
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
```

---

## 4. Sentence Variety — Anti-Repetition Rules

The current system uses "is recommended because" on every card.
Judges reading 8-12 cards in a row will notice.

**Rotation rule**: No reasoning string should start with the same word as the card above it.

**Opening variation bank** — rotate through these:
```
"Your profile shows no experience with..."
"The role requires {skill} for... Your resume doesn't show this yet."
"Based on your resume, {skill} hasn't been developed to role level yet..."
"This course addresses a gap in your profile — {skill} is needed for..."
"{skill} doesn't appear in your resume. The role uses it for..."
"Your background doesn't yet cover {skill}, which the role needs for..."
```

**Implementation**: In `generateReasoningTrace()`, use the card's `order` index
to select a different opening template:
```javascript
const MISSING_OPENERS = [
  (skill, ctx) => `Your profile shows no experience with ${skill}. The role depends on it for ${ctx}.`,
  (skill, ctx) => `The role requires ${skill} for ${ctx}. Your resume doesn't show this yet.`,
  (skill, ctx) => `${skill} doesn't appear in your resume. The role uses it for ${ctx}.`,
  (skill, ctx) => `Your background doesn't yet cover ${skill}, which the role needs for ${ctx}.`,
]

// Select by index: MISSING_OPENERS[course.order % MISSING_OPENERS.length](skill, ctx)
```

---

## 5. Personalization Signals — Surface in SkillsPanel

Add one line of candidate-specific context below the coverage bar.
This makes the panel feel like it's talking to THIS person specifically.

```jsx
// Add below coverage bar in SkillsPanel.jsx:
<p className="text-xs text-slate-500 mt-2 font-mono">
  {confirmedSkills.length > 0
    ? `Your background covers ${confirmedSkills.length} of ${roleSkills.length} requirements — 
       the roadmap addresses the remaining ${gapSkills.length + weakSkills.length}.`
    : `The roadmap builds all ${roleSkills.length} required skills from the ground up.`
  }
</p>
```

---

## 6. What NOT to Change

- Do NOT change the algorithm — it is deterministic and correct
- Do NOT change data structures or API response shapes
- Do NOT add new API calls or LLM calls for reasoning
- Do NOT redesign the layout or component structure
- Do NOT change the dependency graph, metrics bar, or upload form
- Reasoning strings must still be generated from templates — no LLM

---

## 7. Success Test

Run the weak skill test scenario (Alex Rivera resume).

**FAIL** if Docker card says:
> "Docker Essentials is recommended because Docker is required by the role and was not found in your resume."

**PASS** if Docker card says:
> "Your resume mentions 'familiar with Docker' — the role expects packaging and deploying applications consistently at a production level. This course closes the depth gap."

Run the missing skill scenario (James Okafor resume).

**FAIL** if Python card says:
> "Python Fundamentals is recommended because Python is required by the role."

**PASS** if Python card says:
> "Your profile shows no experience with Python. The role depends on it for building backend services and automation scripts. This course builds that foundation from scratch."

---

```
