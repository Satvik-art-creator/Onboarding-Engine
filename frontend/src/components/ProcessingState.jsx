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
