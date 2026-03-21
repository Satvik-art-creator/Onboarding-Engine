import { useState, useEffect } from 'react'
import Header from './components/Header'
import UploadForm from './components/UploadForm'
import ProcessingState from './components/ProcessingState'
import SkillsPanel from './components/SkillsPanel'
import MetricsBar from './components/MetricsBar'
import RoadmapGraph from './components/RoadmapGraph'
import RoadmapView from './components/RoadmapView'
import ErrorBanner from './components/ErrorBanner'
import { analyzeProfile, getResults } from './api/api'

export default function App() {
  const [appState, setAppState] = useState('idle')
  // idle | loading | results | error

  const [analysisData, setAnalysisData] = useState(null)
  const [errorInfo, setErrorInfo] = useState(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const sessionId = params.get('s')
    
    if (sessionId) {
      setAppState('loading')
      getResults(sessionId)
        .then(data => {
          setAnalysisData(data)
          setAppState('results')
        })
        .catch(err => {
          setErrorInfo(err)
          setAppState('error')
        })
    }
  }, [])

  const handleSubmit = async (resumeInput, jdInput, templateId = null) => {
    setAppState('loading')
    setAnalysisData(null)
    setErrorInfo(null)

    try {
      const result = await analyzeProfile(resumeInput, jdInput, templateId)
      setAnalysisData(result)
      setAppState('results')
      
      if (result.sessionId) {
        window.history.pushState({}, '', `?s=${result.sessionId}`)
      }
    } catch (err) {
      setErrorInfo(err)
      setAppState('error')
    }
  }

  const handleReset = () => {
    setAppState('idle')
    setAnalysisData(null)
    setErrorInfo(null)
    window.history.pushState({}, '', window.location.pathname)
  }

  return (
    <div className="min-h-screen bg-slate-50">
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
            <MetricsBar meta={analysisData?.meta} />
            <RoadmapGraph roadmap={analysisData.roadmap} />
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
}
