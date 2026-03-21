export default function Header() {
  return (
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

      </div>
    </header>
  )
}
