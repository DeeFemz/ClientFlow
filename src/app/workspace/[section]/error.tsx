"use client";

export default function WorkspaceSectionError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className="panel report-panel" role="alert">
    <h1>This page couldn’t load</h1>
    <p>Try loading this section again. If the problem continues, return to the dashboard.</p>
    <div className="report-controls">
      <button className="button primary" onClick={reset}>Try again</button>
      <a className="button" href="/dashboard">Dashboard</a>
    </div>
  </section>;
}
