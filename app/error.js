"use client";

export default function GlobalError({ error, reset }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full text-center space-y-3 shadow-sm">
        <h2 className="text-lg font-black text-slate-900">Something went wrong</h2>
        <p className="text-xs text-slate-500 break-words">{error?.message || "Unexpected error while loading page."}</p>
        <div className="flex justify-center gap-2 pt-2">
          <button
            onClick={() => reset?.()}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer"
          >
            Try Again
          </button>
          <button
            onClick={() => typeof window !== "undefined" && window.location.reload()}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      </div>
    </div>
  );
}
