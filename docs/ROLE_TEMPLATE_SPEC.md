# Role Template Selector Spec
## AI-Adaptive Onboarding Engine

- **Feature**: Role template dropdown in UploadForm — replaces JD upload with one click
- **Satisfies**: Briefing "via resume or diagnostic input" requirement
- **Surfaces**: 8 seeded role templates that are currently invisible to users
- **Files changed**: UploadForm.jsx, api.js, routes/analyze.js (one addition)

---

## What It Does

Currently the user must always upload or paste a JD.
This adds a third option for the JD input — "Choose a role template".

The JD input section gets a 3-way toggle:
  [Upload File]  [Paste Text]  [Choose Template]

When "Choose Template" is selected:
- A dropdown appears showing all 8 role templates from the database
- User selects one (e.g. "Warehouse Supervisor")
- The template's required skills are used as the role skill set
- No JD text needs to be uploaded or parsed
- The LLM extraction step for JD is skipped entirely — template skills
  are already normalized skillIds, go straight to gap analysis

---

## Backend Change — routes/analyze.js

Add template mode handling at the top of the POST /api/analyze handler.

```javascript
// At the top of the route handler, before fileParser is called:

const mode        = req.body.mode || 'file'
const jdMode      = req.body.jdMode || 'file'  // NEW: 'file' | 'text' | 'template'
const templateId  = req.body.templateId || null // NEW: template slug if jdMode=template

// If jdMode is 'template', skip JD extraction entirely
// Fetch the template's required skills directly from DB
let jdSkills = null

if (jdMode === 'template') {
  if (!templateId) {
    return next({ code: 'MISSING_JD',
                  message: 'Template ID is required when using template mode.' })
  }
  const template = await catalogService.getRoleTemplate(templateId)
  if (!template) {
    return next({ code: 'MISSING_JD',
                  message: 'Role template not found.' })
  }
  // Convert template requiredSkills to the same format as LLM jdSkills output
  // Template skills are already skillIds — wrap them as { name: skillId, proficiency: 'required' }
  jdSkills = template.requiredSkills.map(rs => ({
    name:        rs.skillId,
    proficiency: 'required'
  }))
} else {
  // existing JD extraction logic runs here (file or text mode)
  // jdSkills gets set by extractionService as normal
}
```

Also add a new catalogService function:

```javascript
// In catalogService.js — add this function
async function getRoleTemplate(templateId) {
  return RoleTemplate.findOne({ templateId }).lean()
}

// Add a function to get ALL templates for the dropdown
async function getAllTemplates() {
  return RoleTemplate.find({}).lean()
}

// Export both alongside existing functions
```

Add a new GET endpoint for the frontend to fetch templates:

```javascript
// In routes/analyze.js
router.get('/catalog/templates', async (req, res, next) => {
  try {
    const templates = await catalogService.getAllTemplates()
    res.json({
      success: true,
      data: { templates, count: templates.length },
      error: null,
      warnings: []
    })
  } catch (err) {
    next(err)
  }
})
```

---

## Frontend Change — api.js

Add two new functions:

```javascript
// Fetch all role templates for the dropdown
export async function getTemplates() {
  const response = await fetch(`${BASE_URL}/api/catalog/templates`)
  const json = await response.json()
  if (!json.success) throw { code: json.error.code, message: json.error.message }
  return json.data.templates
}

// Update analyzeProfile to support template mode
// Add templateId as optional third parameter
export async function analyzeProfile(resumeInput, jdInput, templateId = null) {
  const formData = new FormData()

  // Resume — unchanged
  formData.append('resume', resumeInput)

  // JD — three modes now
  if (templateId) {
    formData.append('jdMode', 'template')
    formData.append('templateId', templateId)
    formData.append('mode', 'file')
  } else if (jdInput instanceof File) {
    formData.append('jobDescription', jdInput)
    formData.append('jdMode', 'file')
    formData.append('mode', 'file')
  } else {
    formData.append('jobDescription', jdInput)
    formData.append('jdMode', 'text')
    formData.append('mode', 'text')
  }

  const response = await fetch(`${BASE_URL}/api/analyze`, {
    method: 'POST',
    body: formData
  })

  const json = await response.json()
  if (!json.success) throw { code: json.error.code, message: json.error.message }
  return json.data
}
```

---

## Frontend Change — UploadForm.jsx

### New state variables to add

```javascript
// Add to existing state:
const [jdInputMode, setJdInputMode]       = useState('file')
// Values: 'file' | 'text' | 'template'
// Note: this replaces the existing jdMode state — rename it

const [selectedTemplate, setSelectedTemplate] = useState(null)
// Shape: { templateId, title, domain, requiredSkills[] } | null

const [templates, setTemplates]           = useState([])
// Fetched from API on component mount

const [templatesLoading, setTemplatesLoading] = useState(false)
```

### Fetch templates on mount

```javascript
// Add useEffect to UploadForm:
useEffect(() => {
  setTemplatesLoading(true)
  getTemplates()
    .then(data => setTemplates(data))
    .catch(() => setTemplates([]))
    .finally(() => setTemplatesLoading(false))
}, [])
```

### Updated validation function

```javascript
const validate = () => {
  const newErrors = { resume: null, jd: null }

  if (!resumeFile) {
    newErrors.resume = 'Please upload your resume (PDF or .txt, max 5MB)'
  }

  if (jdInputMode === 'file' && !jdFile) {
    newErrors.jd = 'Please upload the job description'
  }
  if (jdInputMode === 'text' && jdText.trim().length < 100) {
    newErrors.jd = 'Please paste at least 100 characters of the job description'
  }
  if (jdInputMode === 'template' && !selectedTemplate) {
    newErrors.jd = 'Please select a role template'
  }

  setErrors(newErrors)
  return !newErrors.resume && !newErrors.jd
}
```

### Updated handleSubmit

```javascript
const handleSubmit = () => {
  if (!validate()) return

  if (jdInputMode === 'template') {
    onSubmit(resumeFile, null, selectedTemplate.templateId)
  } else if (jdInputMode === 'file') {
    onSubmit(resumeFile, jdFile, null)
  } else {
    onSubmit(resumeFile, jdText.trim(), null)
  }
}
```

### Updated JD input section JSX

Replace the existing JD input section with this:

```jsx
{/* JD Input Section */}
<div className="mb-8">

  {/* Section label + 3-way toggle */}
  <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
    <label className="text-sm font-medium text-neutral-700">
      Job Description
    </label>

    {/* Mode toggle buttons */}
    <div className="flex items-center bg-neutral-100 rounded-lg p-0.5 gap-0.5">
      {[
        { id: 'file',     label: 'Upload File' },
        { id: 'text',     label: 'Paste Text'  },
        { id: 'template', label: '⚡ Use Template' }
      ].map(opt => (
        <button
          key={opt.id}
          type="button"
          onClick={() => {
            setJdInputMode(opt.id)
            setJdFile(null)
            setJdText('')
            setSelectedTemplate(null)
          }}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150
            ${jdInputMode === opt.id
              ? 'bg-white text-indigo-700 shadow-sm font-semibold'
              : 'text-neutral-500 hover:text-neutral-700'
            }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  </div>

  {/* File upload mode — existing FileDropZone */}
  {jdInputMode === 'file' && (
    <FileDropZone
      label="Job Description"
      file={jdFile}
      error={errors.jd}
      onFileSelect={setJdFile}
    />
  )}

  {/* Text paste mode — existing textarea */}
  {jdInputMode === 'text' && (
    <div>
      <textarea
        className="w-full h-40 px-3 py-2.5 border border-neutral-300 rounded-lg
                   text-sm text-neutral-800 placeholder:text-neutral-400
                   focus:outline-none focus:ring-2 focus:ring-indigo-500
                   focus:border-transparent resize-none"
        placeholder="Paste the full job description here..."
        value={jdText}
        onChange={e => setJdText(e.target.value)}
      />
      <div className="flex justify-between mt-1">
        {errors.jd
          ? <p className="text-sm text-red-500">{errors.jd}</p>
          : <span />}
        <p className="text-xs text-neutral-400">
          {jdText.length} chars {jdText.length < 100 && '(min 100)'}
        </p>
      </div>
    </div>
  )}

  {/* Template selector mode — NEW */}
  {jdInputMode === 'template' && (
    <div>
      {templatesLoading ? (
        <div className="flex items-center gap-2 py-4 text-sm text-neutral-500">
          <div className="animate-spin w-4 h-4 border-2 border-indigo-500
                          border-t-transparent rounded-full" />
          Loading templates...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {templates.map(template => {

            const domainColors = {
              frontend:      'border-indigo-200 bg-indigo-50  text-indigo-700',
              backend:       'border-violet-200 bg-violet-50  text-violet-700',
              data:          'border-cyan-200   bg-cyan-50    text-cyan-700',
              devops:        'border-orange-200 bg-orange-50  text-orange-700',
              operations:    'border-emerald-200 bg-emerald-50 text-emerald-700',
              'soft-skills': 'border-pink-200   bg-pink-50    text-pink-700',
            }

            const isSelected = selectedTemplate?.templateId === template.templateId
            const colors     = domainColors[template.domain] || domainColors['backend']

            return (
              <button
                key={template.templateId}
                type="button"
                onClick={() => setSelectedTemplate(template)}
                className={`text-left p-3 rounded-lg border-2 transition-all duration-150
                  ${isSelected
                    ? 'border-indigo-500 bg-indigo-50 shadow-sm'
                    : 'border-neutral-200 bg-white hover:border-neutral-300'
                  }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-neutral-800">
                    {template.title}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full
                                    font-medium flex-shrink-0 border ${colors}`}>
                    {template.domain}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                  {template.description}
                </p>
                <p className="text-xs text-neutral-400 mt-1">
                  {template.requiredSkills?.length || 0} required skills
                </p>
              </button>
            )
          })}
        </div>
      )}

      {errors.jd && (
        <p className="text-sm text-red-500 mt-2">{errors.jd}</p>
      )}

      {selectedTemplate && (
        <div className="mt-3 p-3 bg-indigo-50 border border-indigo-200
                        rounded-lg flex items-center gap-2">
          <span className="text-indigo-600 text-sm">⚡</span>
          <span className="text-sm text-indigo-700 font-medium">
            {selectedTemplate.title} selected
          </span>
          <span className="text-xs text-indigo-500 ml-auto">
            {selectedTemplate.requiredSkills?.length} skills · JD extraction skipped
          </span>
        </div>
      )}
    </div>
  )}

</div>
```

### Updated submit button disabled condition

```jsx
disabled={
  !resumeFile ||
  (jdInputMode === 'file'     && !jdFile) ||
  (jdInputMode === 'text'     && jdText.length < 100) ||
  (jdInputMode === 'template' && !selectedTemplate)
}
```

### Updated App.jsx handleSubmit signature

```javascript
// App.jsx handleSubmit now accepts templateId
const handleSubmit = async (resumeFile, jdInput, templateId = null) => {
  setAppState('loading')
  setAnalysisData(null)
  setErrorInfo(null)
  try {
    const result = await api.analyzeProfile(resumeFile, jdInput, templateId)
    setAnalysisData(result)
    setAppState('results')
  } catch (err) {
    setErrorInfo(err)
    setAppState('error')
  }
}
```

---

## What the Template Grid Looks Like

```
┌─────────────────────────────┐  ┌─────────────────────────────┐
│ Junior Software Engineer    │  │ Senior Software Engineer    │
│                    [backend]│  │                    [backend]│
│ Entry-level backend role... │  │ Senior-level engineering... │
│ 4 required skills           │  │ 8 required skills           │
└─────────────────────────────┘  └─────────────────────────────┘
┌─────────────────────────────┐  ┌─────────────────────────────┐
│ Data Analyst          [data]│  │ DevOps Engineer      [devops]│
│ Transforms raw business...  │  │ Builds and maintains...     │
│ 5 required skills           │  │ 7 required skills           │
└─────────────────────────────┘  └─────────────────────────────┘
┌─────────────────────────────┐  ┌─────────────────────────────┐
│ HR Coordinator  [soft-skills]│ │ Warehouse Supervisor  [ops] │
│ Supports day-to-day HR...   │  │ Oversees daily warehouse... │
│ 6 required skills           │  │ 7 required skills           │
└─────────────────────────────┘  └─────────────────────────────┘
```

Selected template gets indigo border highlight.

---

```
