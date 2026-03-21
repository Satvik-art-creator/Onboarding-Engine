# UI Redesign Spec — Adaptive Onboarding Engine
## Generated using UI UX Pro Max Skill Reasoning System
## Product Type: SaaS / AI Analytics Platform — Corporate Onboarding Tool

---

## DESIGN SYSTEM OUTPUT

```
+----------------------------------------------------------------------------------------+
|  TARGET: Adaptive Onboarding Engine - RECOMMENDED DESIGN SYSTEM                       |
+----------------------------------------------------------------------------------------+
|                                                                                        |
|  PATTERN: Feature-Rich Showcase + Trust & Authority                                   |
|     Conversion: Analytical trust-building with clear data hierarchy                   |
|     Sections:                                                                          |
|       1. Upload Form (clean, minimal — low friction)                                   |
|       2. Skills Overview (data-forward, scannable)                                     |
|       3. Metrics Bar (bold numbers, impact-first)                                      |
|       4. Dependency Graph (technical credibility)                                      |
|       5. Roadmap Cards (structured, readable)                                          |
|                                                                                        |
|  STYLE: Swiss Modernism 2.0 + Bento Box Grid                                          |
|     Keywords: Precise grid, strong typography, data-forward,                           |
|               purposeful whitespace, editorial clarity                                 |
|     Best For: Enterprise tools, analytics platforms, B2B SaaS,                        |
|               AI products that need to signal reliability over novelty                 |
|     Performance: Excellent | Accessibility: WCAG AA                                    |
|                                                                                        |
|  COLORS:                                                                               |
|     Primary:     #0F172A  (Slate 900 — near-black, authority)                         |
|     Accent:      #2563EB  (Blue 600 — precise, technical, trustworthy)                |
|     Surface:     #F8FAFC  (Slate 50 — cool white, not warm)                           |
|     Card:        #FFFFFF  (Pure white on cool surface)                                 |
|     Border:      #E2E8F0  (Slate 200 — crisp, not soft)                               |
|     Text Primary: #0F172A (Slate 900)                                                  |
|     Text Muted:  #64748B  (Slate 500)                                                  |
|                                                                                        |
|  SEMANTIC COLORS (replace current palette):                                            |
|     Confirmed/Matched: #059669  (Emerald 600 — keep, it works)                        |
|     Weak:          #D97706  (Amber 600 — keep, it works)                              |
|     Missing/Gap:   #DC2626  (Red 600 — upgrade from amber, gaps are critical)         |
|     Prerequisite:  #7C3AED  (Violet 600 — reserved for graph/chain only)              |
|                                                                                        |
|  TYPOGRAPHY:                                                                           |
|     Display/Headings: "Inter" 700-800 weight — tight tracking (-0.02em)               |
|     Body: "Inter" 400-500 — normal tracking                                           |
|     Monospace (reasoning traces): "JetBrains Mono" or "Fira Code"                     |
|     Scale: More aggressive — larger headings, smaller body                             |
|                                                                                        |
|  KEY EFFECTS:                                                                          |
|     - Subtle left-border accent on cards (2px solid accent color)                     |
|     - No rounded-xl everywhere — use rounded-lg for cards, rounded-md for tags        |
|     - Shadows: sharp, not diffuse — shadow-sm only, never shadow-xl                   |
|     - Hover: border color shift, not shadow lift                                       |
|     - Reasoning trace: monospace font on dark bg (#0F172A) — code-editor aesthetic    |
|     - Metric numbers: tabular-nums, very large (text-4xl+), no decoration             |
|                                                                                        |
|  ANTI-PATTERNS TO AVOID (critical for this product type):                             |
|     ✗ Indigo/purple as primary brand color (screams "generic AI tool")                |
|     ✗ Gradient backgrounds on hero/header                                             |
|     ✗ Rounded-full pill buttons everywhere                                             |
|     ✗ Soft drop shadows on everything                                                  |
|     ✗ Emoji as icons                                                                   |
|     ✗ "glassmorphism" effects                                                          |
|     ✗ Animated gradient text                                                           |
|     ✗ Pastel color palette                                                             |
|     ✗ Cards that look identical to every Tailwind UI component library                |
|                                                                                        |
|  PRE-DELIVERY CHECKLIST:                                                               |
|     [ ] No indigo as primary — replaced with slate + blue                              |
|     [ ] Reasoning trace uses monospace font on dark background                         |
|     [ ] Metric numbers use font-variant-numeric: tabular-nums                          |
|     [ ] All hover states use border/color shift, not shadow                            |
|     [ ] Header uses dark background (slate-900), not white                             |
|     [ ] Body background is slate-50 (cool), not neutral-50 (warm)                     |
|     [ ] Gap/missing skills use red tags, not amber (signals urgency)                   |
|     [ ] Dependency graph nodes use sharp corners (rounded-md not rounded-full)         |
|                                                                                        |
+----------------------------------------------------------------------------------------+
```

---

## SPECIFIC COMPONENT REDESIGNS

### 1. Header — Most Visible First Impression

```
BEFORE: White bar, indigo square logo, light text
AFTER:  Dark slate-900 bar, white text, blue accent dot

New Header JSX:
<header className="bg-slate-900 border-b border-slate-800">
  <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4
                  flex items-center gap-3">
    <div className="w-8 h-8 bg-blue-600 rounded-md flex items-center
                    justify-center flex-shrink-0">
      <span className="text-white font-bold text-sm tracking-tight">AO</span>
    </div>
    <div>
      <h1 className="text-base font-semibold text-white tracking-tight">
        Adaptive Onboarding Engine
      </h1>
      <p className="text-xs text-slate-400">
        Personalized learning paths built from your actual skill gap
      </p>
    </div>
    <div className="ml-auto flex items-center gap-1.5">
      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
      <span className="text-xs text-slate-400">Live</span>
    </div>
  </div>
</header>

Background: bg-slate-50 (replace bg-neutral-50 everywhere)
```

### 2. Page Background

```
BEFORE: bg-neutral-50 (warm gray — generic)
AFTER:  bg-slate-50 (cool gray — more technical/precise feel)

In App.jsx:
<div className="min-h-screen bg-slate-50">
```

### 3. Upload Form Card

```
BEFORE: White card, rounded-xl, indigo CTA button
AFTER:  White card, left border accent, blue CTA, sharper corners

Key changes:
- Add: border-l-4 border-l-blue-600 to the main form card
- Replace: rounded-xl → rounded-lg on card
- Replace: bg-indigo-600 → bg-blue-600 on submit button
- Replace: focus:ring-indigo-500 → focus:ring-blue-500 on inputs
- Add: font-mono text-xs to the "PDF or .txt · Max 5MB" helper text
  (signals technical precision)
- Template selector active state:
  Replace: border-indigo-500 bg-indigo-50 → border-blue-600 bg-blue-50
```

### 4. Skills Overview Panel

```
BEFORE: White card, indigo coverage bar
AFTER:  White card with top border accent, blue coverage bar,
        gap skills use RED not amber

Key changes:
- Coverage bar: bg-indigo-500 → bg-blue-600
- Gap skill tags: bg-amber-50 border-amber-300 text-amber-800
  → bg-red-50 border-red-200 text-red-700
  (missing skills should feel urgent, not cautionary)
- Confirmed tag icon: keep emerald
- Weak tag: keep amber/orange — it's distinct from both confirmed and missing
- Add top accent border to Skills Overview card:
  border-t-2 border-t-blue-600
```

### 5. MetricsBar — The Most Important Panel

```
BEFORE: 4 pastel-background cards, soft colors
AFTER:  Dark slate-900 background panel, white/colored numbers
        This makes it look like a real analytics dashboard

Replace MetricsBar outer div:
<div className="bg-slate-900 rounded-lg p-5 my-6
                grid grid-cols-2 lg:grid-cols-4 gap-px
                border border-slate-800">

Each metric card:
<div className="bg-slate-800 p-4 flex flex-col gap-1
                first:rounded-tl-md last:rounded-tr-md">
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

Context sentence below MetricsBar:
<p className="text-xs text-slate-500 text-center mt-3">
  ...same content, just slate color instead of neutral
```

### 6. Reasoning Trace Block — The Signature Element

```
BEFORE: bg-indigo-50 border-l-4 border-indigo-300 — pastel, forgettable
AFTER:  bg-slate-900 text with monospace font — code editor aesthetic
        This is your most unique element — make it look like one

Replace the reasoning block inside RoadmapCard:
<div className="mt-3 bg-slate-900 rounded-md px-4 py-3 border border-slate-800">
  <p className="text-xs font-semibold text-slate-500 uppercase
                tracking-widest mb-1.5 font-sans">
    Why this course
  </p>
  <p className="text-sm text-slate-300 font-mono leading-relaxed">
    {course.reasoning}
  </p>
</div>

Add to index.css or tailwind config:
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap');

.font-mono { font-family: 'JetBrains Mono', 'Fira Code', monospace; }
```

### 7. Roadmap Cards

```
BEFORE: White card, hover shadow lift, indigo step badge
AFTER:  White card, left border on hover, blue step badge,
        sharper feel

Key changes:
- Step number badge: bg-indigo-600 → bg-slate-900
- Card hover: hover:shadow-md → hover:border-l-4 hover:border-l-blue-600
  transition-all duration-150
- Card base border: border-neutral-200 → border-slate-200
- "Covers:" label: text-neutral-400 → text-slate-400 font-mono text-xs
- Verified badge: keep emerald — it's the right color for this

Level badge updates:
  beginner:     bg-slate-100 text-slate-600  (not green — level is neutral info)
  intermediate: bg-blue-50 text-blue-700     (blue = the brand)
  advanced:     bg-slate-900 text-white      (high contrast = high stakes)
```

### 8. Learning Dependency Graph

```
BEFORE: White panel, colored nodes
AFTER:  Slate-50 panel with slate-900 header, nodes get sharp borders

Key changes:
- Panel bg: bg-white → bg-slate-50 border border-slate-200
- Header text: text-neutral-800 → text-slate-800 font-semibold tracking-tight
- Add font-mono to header subtitle:
  "— prerequisites must be completed left to right" → font-mono text-xs
- Node boxes: keep domain colors BUT change border radius:
  rounded-lg → rounded-md (sharper = more technical)
- Arrow color: text-neutral-400 → text-slate-400
```

### 9. Gap Breakdown Panel

```
BEFORE: Three sections with generic pill tags
AFTER:  Clean sections with left-border category indicators

Category headers:
  Matched:  left border emerald, text-emerald-700 font-mono text-xs
  Weak:     left border amber, text-amber-700 font-mono text-xs
  Missing:  left border red, text-red-700 font-mono text-xs

This makes the three categories visually distinct at a glance
```

---

## COLOR REPLACEMENT MAP
## Find-and-replace these classes across ALL components

| Old Class | New Class | Where |
|-----------|-----------|-------|
| bg-neutral-50 | bg-slate-50 | App.jsx, page backgrounds |
| bg-indigo-600 | bg-blue-600 | Buttons, CTAs, step badges |
| bg-indigo-50 | bg-blue-50 | Active states, reasoning block → bg-slate-900 |
| border-indigo-500 | border-blue-600 | Focus, selected states |
| text-indigo-600 | text-blue-600 | Links, accents |
| text-indigo-700 | text-blue-700 | Tag text |
| border-indigo-300 | border-blue-200 | Subtle borders |
| focus:ring-indigo-500 | focus:ring-blue-500 | Form inputs |
| bg-amber-50 border-amber-300 text-amber-800 | bg-red-50 border-red-200 text-red-700 | Gap/missing skill tags ONLY |
| hover:shadow-md | hover:border-l-2 hover:border-l-blue-600 | Card hover states |
| rounded-xl | rounded-lg | Cards |
| rounded-full (buttons) | rounded-md | Submit buttons |

---

```
