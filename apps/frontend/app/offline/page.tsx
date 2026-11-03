
"use client";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#050508] px-6 text-center text-white">
      <div className="mb-6 text-6xl">🐱</div>

      <h1 className="mb-3 text-3xl font-bold">
        You're offline
      </h1>

      <p className="mb-6 max-w-md text-gray-400">
        Copy Cat needs an internet connection to load your latest
        posts, messages, and Clone data.
      </p>

      <button
        onClick={() => window.location.reload()}
        className="rounded-xl bg-blue-500 px-6 py-3 font-semibold text-white transition hover:bg-blue-600"
      >
        Try again
      </button>
    </main>
  );
}
