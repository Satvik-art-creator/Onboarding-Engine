# Frontend Guidelines & UI Specification
## AI-Adaptive Onboarding Engine

- **Version**: 1.1
- **Last Updated**: 2026-03-20
- **Framework**: React 18 + Vite
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **State**: React state only
- **UI Principle**: Keep the interface clear, fast, and judge-friendly without breaking alignment with the backend and algorithm contracts.

---

## 1. Design Principles

1. **Progressive disclosure** — show upload first, then loading, then either results or error.
2. **Clarity over decoration** — every visible block must explain something useful.
3. **Reasoning traces stay visible** — no hidden accordions for the main explanation path.
4. **Explicit states always** — no blank screens, silent failures, or invisible loading.
5. **Contract-driven UI** — frontend must reflect the real backend response shape, not an invented one.
6. **Do not hardcode contradictions** — the UI must align with the latest backend/API behavior.

---

## 2. Design Tokens

### Color palette
```css
--color-primary:        #6366f1;
--color-primary-hover:  #4f46e5;
--color-primary-dark:   #4338ca;
--color-primary-light:  #eef2ff;
--color-primary-border: #c7d2fe;

--color-confirmed-bg:     #ecfdf5;
--color-confirmed-border: #6ee7b7;
--color-confirmed-text:   #065f46;

--color-gap-bg:     #fffbeb;
--color-gap-border: #fcd34d;
--color-gap-text:   #92400e;

--color-surplus-bg:     #f9fafb;
--color-surplus-border: #d1d5db;
--color-surplus-text:   #6b7280;

--color-error:        #ef4444;
--color-error-bg:     #fef2f2;
--color-error-border: #fca5a5;
--color-warning-bg:   #fffbeb;

--color-neutral-50:  #f9fafb;
--color-neutral-100: #f3f4f6;
--color-neutral-200: #e5e7eb;
--color-neutral-400: #9ca3af;
--color-neutral-500: #6b7280;
--color-neutral-600: #4b5563;
--color-neutral-700: #374151;
--color-neutral-800: #1f2937;
--color-neutral-900: #111827;
```

### Typography
- Font: `Inter`, fallback `system-ui, sans-serif`
- `text-xs` → metadata, warning notes
- `text-sm` → reasoning text, labels, secondary UI
- `text-base` → body copy
- `text-lg` → subsection titles
- `text-xl` → panel titles
- `text-2xl` → section titles
- `text-3xl` → main heading

### Skill tag classes

| Tag Type | Tailwind Classes |
|----------|------------------|
| Confirmed | `bg-emerald-50 border border-emerald-300 text-emerald-800` |
| Weak | `bg-orange-50 border border-orange-300 text-orange-800` |
| Missing | `bg-amber-50 border border-amber-300 text-amber-800` |
| Surplus | `bg-neutral-100 border border-neutral-300 text-neutral-500` |
| Role Skill | `bg-indigo-50 border border-indigo-200 text-indigo-700` |

Base classes for all tags:
```text
px-2.5 py-0.5 rounded-full text-sm font-medium inline-flex items-center gap-1
```

### Level badge classes

| Level | Tailwind Classes |
|-------|------------------|
| beginner | `bg-emerald-100 text-emerald-700 text-xs font-medium px-2 py-0.5 rounded` |
| intermediate | `bg-indigo-100 text-indigo-700 text-xs font-medium px-2 py-0.5 rounded` |
| advanced | `bg-red-100 text-red-700 text-xs font-medium px-2 py-0.5 rounded` |

---

## 3. Layout System

### Page container
```jsx
<div className="min-h-screen bg-neutral-50">
  <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    {content}
  </div>
</div>
```

### Spacing
- major sections: `mb-8`
- list spacing: `space-y-4`
- default card padding: `p-6`
- compact block padding: `p-4`

### Grid rules
```jsx
<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
  <div>{leftPanel}</div>
  <div>{rightPanel}</div>
</div>
```

### Responsive rules
- below `lg`: collapse to single column
- no horizontal scroll for main content
- roadmap cards stay full width
- text areas and drop zones must remain usable on narrow screens

---

## 4. App State Model

`App.jsx` owns the top-level state.

```javascript
const [appState, setAppState] = useState('idle')
// idle | loading | results | error

const [analysisData, setAnalysisData] = useState(null)
const [errorInfo, setErrorInfo] = useState(null)
```

### State transitions
```text
idle -> loading -> results
idle -> loading -> error
results -> idle
error -> idle
```

### `handleSubmit`
```javascript
const handleSubmit = async (resumeInput, jdInput, mode) => {
  setAppState('loading')
  setAnalysisData(null)
  setErrorInfo(null)

  try {
    const result = await api.analyzeProfile(resumeInput, jdInput, mode)
    setAnalysisData(result)
    setAppState('results')
  } catch (err) {
    setErrorInfo(err)
    setAppState('error')
  }
}
```

### `handleReset`
```javascript
const handleReset = () => {
  setAppState('idle')
  setAnalysisData(null)
  setErrorInfo(null)
}
```

### Important correction
The older spec assumed a frontend response shape that no longer fully matches the cleaned backend contract. This version treats the backend response as the source of truth.

---

## 5. App Shell

```jsx
return (
  <div className="min-h-screen bg-neutral-50">
    <Header />

    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {appState === 'idle' && (
        <UploadForm onSubmit={handleSubmit} />
      )}

      {appState === 'loading' && (
        <ProcessingState />
      )}

      {appState === 'results' && (
        <>
          <SkillsPanel data={analysisData} />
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
              className="px-6 py-2.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-700 font-medium rounded-lg transition-colors duration-200"
            >
              Analyze Another Profile
            </button>
          </div>
        </>
      )}

      {appState === 'error' && (
        <ErrorBanner error={errorInfo} onRetry={handleReset} />
      )}
    </div>
  </div>
)
```

---

## 6. Component Specifications

### `Header.jsx`
Keep it simple. No nav, no distractions.

```jsx
export default function Header() {
  return (
    <header className="bg-white border-b border-neutral-200">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-3">
        <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
          <span className="text-white font-bold text-sm">AO</span>
        </div>
        <div>
          <h1 className="text-lg font-semibold text-neutral-900">
            Adaptive Onboarding Engine
          </h1>
          <p className="text-xs text-neutral-500">
            Personalized learning paths based on real role gaps
          </p>
        </div>
      </div>
    </header>
  )
}
```

---

### `UploadForm.jsx`

### Purpose
Collect resume and JD input with strong client-side validation before API call.

### Internal state
```javascript
const [mode, setMode] = useState('file')
const [resumeFile, setResumeFile] = useState(null)
const [resumeText, setResumeText] = useState('')
const [jdFile, setJdFile] = useState(null)
const [jdText, setJdText] = useState('')
const [errors, setErrors] = useState({
  resume: null,
  jd: null
})
```

### Why this is better
The old version forced resume to file-only while the backend supports text mode. That mismatch is stupid. The frontend should not artificially block valid backend behavior.

### Validation
```javascript
const validate = () => {
  const nextErrors = { resume: null, jd: null }

  if (mode === 'file') {
    if (!resumeFile) nextErrors.resume = 'Please upload your resume.'
    if (!jdFile) nextErrors.jd = 'Please upload the job description.'
  }

  if (mode === 'text') {
    if (!resumeText.trim() || resumeText.trim().length < 100) {
      nextErrors.resume = 'Please paste at least 100 characters of resume text.'
    }
    if (!jdText.trim() || jdText.trim().length < 100) {
      nextErrors.jd = 'Please paste at least 100 characters of job description text.'
    }
  }

  setErrors(nextErrors)
  return !nextErrors.resume && !nextErrors.jd
}
```

### Submit behavior
```javascript
const handleSubmit = () => {
  if (!validate()) return

  if (mode === 'file') {
    onSubmit(resumeFile, jdFile, 'file')
  } else {
    onSubmit(resumeText.trim(), jdText.trim(), 'text')
  }
}
```

### File drop zone
Keep the original structure, but do not use label text to generate element IDs. That is brittle.

```jsx
function FileDropZone({ id, label, file, error, onFileSelect }) {
  const [isDragOver, setIsDragOver] = useState(false)

  const borderClass = file
    ? 'border-2 border-emerald-300 bg-emerald-50'
    : isDragOver
      ? 'border-dashed border-2 border-indigo-400 bg-indigo-50'
      : 'border-dashed border-2 border-neutral-300 bg-white hover:border-neutral-400'

  return (
    <div>
      <label className="block text-sm font-medium text-neutral-700 mb-1.5">
        {label}
      </label>

      <div
        className={`${borderClass} rounded-lg p-6 text-center cursor-pointer transition-colors duration-200`}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true) }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragOver(false)
          const file = e.dataTransfer.files?.[0]
          if (file) onFileSelect(file)
        }}
        onClick={() => document.getElementById(id)?.click()}
      >
        <input
          id={id}
          type="file"
          accept=".pdf,.txt"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) onFileSelect(file)
          }}
        />

        {file ? (
          <div className="flex items-center justify-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-500" />
            <span className="text-sm font-medium text-emerald-700">
              {file.name}
            </span>
            <span className="text-xs text-emerald-500">
              ({(file.size / 1024).toFixed(0)} KB)
            </span>
          </div>
        ) : (
          <div>
            <Upload className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
            <p className="text-sm text-neutral-600">
              Drop your file here or <span className="text-indigo-600 font-medium">browse</span>
            </p>
            <p className="text-xs text-neutral-400 mt-1">PDF or .txt · Max 5MB</p>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-500 mt-1.5">{error}</p>}
    </div>
  )
}
```

### UploadForm layout
```jsx
return (
  <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-8 max-w-2xl mx-auto mt-8">
    <h2 className="text-2xl font-semibold text-neutral-900 mb-1">
      Analyze Your Profile
    </h2>
    <p className="text-neutral-500 text-sm mb-8">
      Add your resume and job description to generate a personalized roadmap.
    </p>

    <div className="flex items-center justify-end mb-6">
      <button
        type="button"
        onClick={() => {
          setMode((m) => m === 'file' ? 'text' : 'file')
          setResumeFile(null)
          setResumeText('')
          setJdFile(null)
          setJdText('')
          setErrors({ resume: null, jd: null })
        }}
        className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
      >
        {mode === 'file' ? 'Paste text instead →' : '← Upload files instead'}
      </button>
    </div>

    {mode === 'file' ? (
      <div className="space-y-6">
        <FileDropZone
          id="resume-upload"
          label="Your Resume"
          file={resumeFile}
          error={errors.resume}
          onFileSelect={setResumeFile}
        />

        <FileDropZone
          id="jd-upload"
          label="Job Description"
          file={jdFile}
          error={errors.jd}
          onFileSelect={setJdFile}
        />
      </div>
    ) : (
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">
            Resume Text
          </label>
          <textarea
            className="w-full h-40 px-3 py-2.5 border border-neutral-300 rounded-lg text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
            placeholder="Paste your full resume text here..."
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
          />
          {errors.resume && <p className="text-sm text-red-500 mt-1.5">{errors.resume}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">
            Job Description Text
          </label>
          <textarea
            className="w-full h-40 px-3 py-2.5 border border-neutral-300 rounded-lg text-sm text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
            placeholder="Paste the full job description here..."
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
          />
          {errors.jd && <p className="text-sm text-red-500 mt-1.5">{errors.jd}</p>}
        </div>
      </div>
    )}

    <button
      onClick={handleSubmit}
      className="w-full mt-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors duration-200 flex items-center justify-center gap-2"
    >
      <span>Analyze My Profile</span>
      <ArrowRight className="w-4 h-4" />
    </button>
  </div>
)
```

---

### `ProcessingState.jsx`

Do not promise timing. The old “10–25 seconds” line is unnecessary and can backfire.

```jsx
export default function ProcessingState() {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <div className="animate-spin rounded-full h-12 w-12 border-4 border-neutral-200 border-t-indigo-600 mb-6" />
      <h2 className="text-xl font-semibold text-neutral-800 mb-2">
        Analyzing your profile...
      </h2>
      <p className="text-sm text-neutral-500 text-center max-w-sm mb-8">
        Extracting skills, computing gaps, and building your roadmap.
      </p>

      <div className="space-y-3 text-sm text-neutral-500">
        {[
          'Reading your inputs',
          'Extracting and normalizing skills',
          'Building your roadmap'
        ].map((step, i) => (
          <div
            key={i}
            className="flex items-center gap-2"
            style={{ opacity: 1, animation: `fadeIn 0.5s ease ${i * 0.8}s both` }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
            {step}
          </div>
        ))}
      </div>
    </div>
  )
}
```

---

### `SkillsPanel.jsx`

### Purpose
Show:
- candidate skills
- role skills
- matched skills
- weak skills
- missing skills
- coverage summary
- no-gap state

### Important correction
The old version still centered around `confirmedSkills` and `gapSkills` only. That is behind your updated algorithm. The UI should surface `weakSkills` separately.

### No-gap state
```jsx
if (data.status === 'NO_GAP_FOUND' || (data.missingSkills.length === 0 && data.weakSkills.length === 0)) {
  return (
    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-8 text-center">
      <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
      <h3 className="text-xl font-semibold text-emerald-800 mb-1">
        No critical gaps found
      </h3>
      <p className="text-emerald-700 text-sm">
        The current profile covers the role-critical skills detected by the system.
      </p>
    </div>
  )
}
```

### Coverage summary
```jsx
<div className="bg-white border border-neutral-200 rounded-xl p-6 mb-6">
  <div className="flex items-center justify-between mb-3 flex-wrap gap-3">
    <h2 className="text-xl font-semibold text-neutral-900">Skills Overview</h2>
    <div className="flex items-center gap-4 text-sm flex-wrap">
      <span className="flex items-center gap-1.5 text-emerald-700">
        <CheckCircle className="w-4 h-4" />
        {data.matchedSkills.length} matched
      </span>
      <span className="flex items-center gap-1.5 text-orange-700">
        <AlertTriangle className="w-4 h-4" />
        {data.weakSkills.length} weak
      </span>
      <span className="flex items-center gap-1.5 text-amber-700">
        <AlertTriangle className="w-4 h-4" />
        {data.missingSkills.length} missing
      </span>
    </div>
  </div>

  <div className="flex items-center gap-3">
    <div className="flex-1 h-2 bg-neutral-100 rounded-full overflow-hidden">
      <div
        className="h-full bg-indigo-500 rounded-full transition-all duration-700"
        style={{ width: `${data.meta.coveragePercent}%` }}
      />
    </div>
    <span className="text-sm font-semibold text-indigo-700 whitespace-nowrap">
      {data.meta.coveragePercent}% covered
    </span>
  </div>
</div>
```

### Grid layout
Use three cards, not just two, because judges need clearer separation.

```jsx
<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
  <SkillListCard title="Your Skills" items={data.candidateSkills} type="candidate" data={data} />
  <SkillListCard title="Role Requirements" items={data.roleSkills} type="role" data={data} />
  <GapBreakdownCard data={data} />
</div>
```

That is more readable than making users infer everything from two mixed lists.

---

### `RoadmapView.jsx`

Keep the roadmap container simple, but align wording with the actual algorithm behavior.

```jsx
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

      {uncoveredGaps?.length > 0 && (
        <div className="mt-6 p-4 bg-neutral-50 border border-neutral-200 rounded-lg text-sm text-neutral-500">
          <span className="font-medium text-neutral-700">Catalog limitation:</span>{' '}
          no mapped course currently exists for {uncoveredGaps.join(', ')}.
        </div>
      )}
    </div>
  )
}
```

---

### `RoadmapCard.jsx`

The old version displayed `skillsAddressed` as raw `skillId` strings. That looks sloppy. Use best-effort canonical names when available.

```jsx
export default function RoadmapCard({ course, index }) {
  const levelClasses = {
    beginner: 'bg-emerald-100 text-emerald-700',
    intermediate: 'bg-indigo-100 text-indigo-700',
    advanced: 'bg-red-100 text-red-700'
  }

  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-6 hover:shadow-md transition-shadow duration-200 flex gap-5">
      <div className="flex-shrink-0">
        <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm font-bold">
          {index + 1}
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
          <h3 className="text-lg font-semibold text-neutral-900">
            {course.title}
          </h3>

          <div className="flex items-center gap-2 flex-shrink-0">
            <span className={`text-xs font-medium px-2 py-0.5 rounded ${levelClasses[course.level]}`}>
              {course.level}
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
            <span className="text-xs text-neutral-400 font-medium uppercase tracking-wide">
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

        <div className="border-l-4 border-indigo-300 bg-indigo-50 rounded-r-lg px-4 py-3">
          <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wide mb-1">
            Why this course?
          </p>
          <p className="text-sm text-indigo-800">
            {course.reasoning}
          </p>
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
    </div>
  )
}
```

---

### `ErrorBanner.jsx`

Good structure already. Keep it, but allow better retry language.

```jsx
export default function ErrorBanner({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-24">
      <div className="bg-red-50 border border-red-200 rounded-xl p-8 max-w-md w-full text-center">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-neutral-900 mb-2">
          Analysis failed
        </h3>
        <p className="text-sm text-neutral-600 mb-6">
          {error?.message || 'An unexpected error occurred.'}
        </p>
        <button
          onClick={onRetry}
          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg transition-colors duration-200"
        >
          Start Over
        </button>
        {error?.code && (
          <p className="text-xs text-neutral-400 mt-4">
            Error code: {error.code}
          </p>
        )}
      </div>
    </div>
  )
}
```

---

## 7. `api.js`

### Important correction
The old version did not let resume text mode exist, even though the backend spec supports it. Fix that.

```javascript
const BASE_URL = import.meta.env.VITE_API_BASE_URL

export async function analyzeProfile(resumeInput, jdInput, mode = 'file') {
  const formData = new FormData()

  if (mode === 'file') {
    formData.append('resume', resumeInput)
    formData.append('jobDescription', jdInput)
    formData.append('mode', 'file')
  } else {
    formData.append('resume', resumeInput)
    formData.append('jobDescription', jdInput)
    formData.append('mode', 'text')
  }

  const response = await fetch(`${BASE_URL}/api/analyze`, {
    method: 'POST',
    body: formData
  })

  const json = await response.json()

  if (!json.success) {
    throw { code: json.error.code, message: json.error.message }
  }

  return json.data
}

export async function getResults(sessionId) {
  const response = await fetch(`${BASE_URL}/api/results/${sessionId}`)
  const json = await response.json()

  if (!json.success) {
    throw { code: json.error.code, message: json.error.message }
  }

  return json.data
}
```

### Rule
Do not manually set multipart content type. Let the browser do it.

---

## 8. Icons

Use only what the app needs:

```javascript
import {
  Upload,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  ArrowRight,
  Clock,
  Link,
  Info
} from 'lucide-react'
```

No icon spam.

---

## 9. `index.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

@layer base {
  body {
    font-family: 'Inter', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to   { opacity: 1; transform: translateY(0); }
}
```

---

## 10. `vite.config.js`

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
})
```

---

## 11. Edge Case Behavior

| Condition | Component | Behavior |
|-----------|-----------|----------|
| `status === NO_GAP_FOUND` | `SkillsPanel` | show no-gap success state |
| `meta.isTruncated === true` | `RoadmapView` | show truncation notice |
| `uncoveredGaps.length > 0` | `RoadmapView` | show catalog limitation note |
| `unrecognizedCandidateSkills.length > 0` | `SkillsPanel` | show taxonomy footnote |
| upload invalid | `UploadForm` | block submit and show inline error |
| 503 extraction failure | `ErrorBanner` | show provider/fallback failure message |
| 422 parse failure | `ErrorBanner` | show file parsing message |
| `isPrerequisiteFor` empty | `RoadmapCard` | render nothing extra |
| roadmap empty | `RoadmapView` | return `null` |

---

## 12. Final Frontend Rule

The frontend should not invent product behavior.
It should reflect the actual system:
1. clear input
2. visible processing
3. explicit result breakdown
4. visible reasoning
5. honest failure states

That is what judges trust.
