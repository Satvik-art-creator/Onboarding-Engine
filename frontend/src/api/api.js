/**
 * api.js
 *
 * HTTP client for the Adaptive Onboarding Engine backend.
 * Supports both file mode (multipart) and text mode (JSON via FormData).
 * Uses Vite proxy (/api → localhost:5000).
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

export async function getTemplates() {
  const response = await fetch(`${BASE_URL}/api/catalog/templates`)
  const json = await response.json()
  if (!json.success) throw { code: json.error?.code, message: json.error?.message }
  return json.data.templates
}

export async function analyzeProfile(resumeInput, jdInput, templateId = null) {
  const formData = new FormData()

  if (resumeInput instanceof File) {
    formData.append('resume', resumeInput)
    formData.append('mode', 'file')
  } else {
    formData.append('resumeText', resumeInput)
    formData.append('mode', 'text')
  }

  if (templateId) {
    formData.append('jdMode', 'template')
    formData.append('templateId', templateId)
  } else if (jdInput instanceof File) {
    formData.append('jobDescription', jdInput)
    formData.append('jdMode', 'file')
  } else {
    formData.append('jobDescriptionText', jdInput)
    formData.append('jdMode', 'text')
  }

  let response
  try {
    response = await fetch(`${BASE_URL}/api/analyze`, {
      method: 'POST',
      body: formData
    })
  } catch (networkErr) {
    throw {
      code: 'NETWORK_ERROR',
      message: 'Could not reach the server. Please check your connection and try again.'
    }
  }

  let json
  try {
    json = await response.json()
  } catch (parseErr) {
    throw {
      code: 'INTERNAL_ERROR',
      message: `Server returned an unexpected response (HTTP ${response.status}).`
    }
  }

  if (!json.success) {
    throw { code: json.error?.code, message: json.error?.message }
  }

  return json.data
}

export async function getResults(sessionId) {
  const response = await fetch(`${BASE_URL}/api/results/${sessionId}`)
  const json = await response.json()

  if (!json.success) {
    throw { code: json.error?.code, message: json.error?.message }
  }

  return json.data
}
