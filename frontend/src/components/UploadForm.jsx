import { useState, useEffect } from 'react'
import { Upload, CheckCircle, ArrowRight } from 'lucide-react'
import { motion } from 'motion/react'
import { getTemplates } from '../api/api'

function FileDropZone({ id, label, file, error, onFileSelect }) {
  const [isDragOver, setIsDragOver] = useState(false)

  const borderClass = file
    ? 'border-2 border-emerald-300 bg-emerald-50'
    : isDragOver
      ? 'border-dashed border-2 border-blue-400 bg-blue-50'
      : 'border-dashed border-2 border-slate-300 bg-white hover:border-slate-400'

  return (
    <div>
      <div
        className={`${borderClass} rounded-lg p-6 text-center cursor-pointer transition-colors duration-200`}
        onDragOver={(e) => { e.preventDefault(); setIsDragOver(true) }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragOver(false)
          const droppedFile = e.dataTransfer.files?.[0]
          if (droppedFile) onFileSelect(droppedFile)
        }}
        onClick={() => document.getElementById(id)?.click()}
      >
        <input
          id={id}
          type="file"
          accept=".pdf,.txt"
          className="hidden"
          onChange={(e) => {
            const selected = e.target.files?.[0]
            if (selected) onFileSelect(selected)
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
            <p className="text-sm text-slate-600">
              Drop your {label} here or <span className="text-blue-600 font-medium">browse</span>
            </p>
            <p className="text-xs text-slate-400 mt-1 font-mono">PDF or .txt · Max 5MB</p>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-500 mt-1.5">{error}</p>}
    </div>
  )
}

export default function UploadForm({ onSubmit }) {
  const [mode, setMode] = useState('file') // controls Resume mode
  const [resumeFile, setResumeFile] = useState(null)
  const [resumeText, setResumeText] = useState('')
  
  const [jdFile, setJdFile] = useState(null)
  const [jdText, setJdText] = useState('')
  const [errors, setErrors] = useState({ resume: null, jd: null })

  // NEW STATES
  const [jdInputMode, setJdInputMode] = useState('file')
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [templates, setTemplates] = useState([])
  const [templatesLoading, setTemplatesLoading] = useState(false)

  // Fetch templates on mount
  useEffect(() => {
    setTemplatesLoading(true)
    getTemplates()
      .then(data => setTemplates(data))
      .catch(() => setTemplates([]))
      .finally(() => setTemplatesLoading(false))
  }, [])

  const validate = () => {
    const newErrors = { resume: null, jd: null }

    if (mode === 'file' && !resumeFile) {
      newErrors.resume = 'Please upload your resume (PDF or .txt, max 5MB)'
    } else if (mode === 'text' && resumeText.trim().length < 100) {
      newErrors.resume = 'Please paste at least 100 characters of resume text'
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

  const handleSubmit = () => {
    if (!validate()) return

    const resumeData = mode === 'file' ? resumeFile : resumeText.trim()

    if (jdInputMode === 'template') {
      onSubmit(resumeData, null, selectedTemplate.templateId)
    } else if (jdInputMode === 'file') {
      onSubmit(resumeData, jdFile, null)
    } else {
      onSubmit(resumeData, jdText.trim(), null)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="bg-white rounded-lg border border-slate-200 border-l-4 border-l-blue-600 shadow-sm p-8 max-w-2xl mx-auto mt-8"
    >
      <h2 className="text-2xl font-semibold text-neutral-900 mb-1">
        Analyze Your Profile
      </h2>
      <p className="text-neutral-500 text-sm mb-8">
        Add your resume and job description to generate a personalized roadmap.
      </p>

      {/* Resume Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <label className="text-sm font-medium text-neutral-700">
            Your Resume
          </label>
          <button
            type="button"
            onClick={() => {
              setMode((m) => m === 'file' ? 'text' : 'file')
              setResumeFile(null)
              setResumeText('')
              setErrors({ ...errors, resume: null })
            }}
            className="text-xs text-blue-600 hover:text-blue-700 font-medium"
          >
            {mode === 'file' ? 'Paste text instead →' : '← Upload file instead'}
          </button>
        </div>

        {mode === 'file' ? (
          <FileDropZone
            id="resume-upload"
            label="Resume file"
            file={resumeFile}
            error={errors.resume}
            onFileSelect={setResumeFile}
          />
        ) : (
          <div>
            <textarea
            className="w-full h-40 px-3 py-2.5 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              placeholder="Paste your full resume text here..."
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
            />
            {errors.resume && <p className="text-sm text-red-500 mt-1.5">{errors.resume}</p>}
          </div>
        )}
      </div>

      {/* JD Input Section */}
      <div className="mb-8">

        {/* Section label + 3-way toggle */}
        <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
          <label className="text-sm font-medium text-neutral-700">
            Job Description
          </label>

          {/* Mode toggle buttons */}
          <div className="flex items-center bg-slate-100 rounded-lg p-0.5 gap-0.5">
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
                    ? 'bg-white text-blue-700 shadow-sm font-semibold'
                    : 'text-slate-500 hover:text-slate-700'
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
            id="jd-upload"
            label="Job Description file"
            file={jdFile}
            error={errors.jd}
            onFileSelect={setJdFile}
          />
        )}

        {/* Text paste mode — existing textarea */}
        {jdInputMode === 'text' && (
          <div>
            <textarea
              className="w-full h-40 px-3 py-2.5 border border-slate-300 rounded-lg
                        text-sm text-slate-800 placeholder:text-slate-400
                        focus:outline-none focus:ring-2 focus:ring-blue-500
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
              <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                <div className="animate-spin w-4 h-4 border-2 border-blue-600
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
                          ? 'border-blue-600 bg-blue-50 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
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
              <div className="mt-3 p-3 bg-blue-50 border border-blue-200
                              rounded-lg flex items-center gap-2">
                <span className="text-blue-600 text-sm">⚡</span>
                <span className="text-sm text-blue-700 font-medium">
                  {selectedTemplate.title} selected
                </span>
                <span className="text-xs text-blue-500 ml-auto flex-shrink-0">
                  {selectedTemplate.requiredSkills?.length} skills · JD extraction skipped
                </span>
              </div>
            )}
          </div>
        )}

      </div>

      <button
        onClick={handleSubmit}
        disabled={
          (mode === 'file' && !resumeFile) ||
          (mode === 'text' && resumeText.length < 100) ||
          (jdInputMode === 'file'     && !jdFile) ||
          (jdInputMode === 'text'     && jdText.length < 100) ||
          (jdInputMode === 'template' && !selectedTemplate)
        }
        className="w-full py-3 bg-blue-600 text-white font-semibold rounded-md transition-colors duration-200 flex items-center justify-center gap-2 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed"
      >
        <span>Analyze My Profile</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </motion.div>
  )
}
