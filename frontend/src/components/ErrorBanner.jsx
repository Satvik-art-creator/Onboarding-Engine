import { AlertCircle } from 'lucide-react'
import { motion } from 'motion/react'

export default function ErrorBanner({ error, onRetry }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col items-center justify-center py-24"
    >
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
    </motion.div>
  )
}
