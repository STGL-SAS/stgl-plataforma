export default function NegocioLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-5">
      <div className="mb-6 h-8 w-48 animate-pulse rounded bg-[var(--cmd-panel-hover)]" />
      <div className="space-y-3">
        <div className="h-24 animate-pulse rounded-lg bg-[var(--cmd-panel)]" />
        <div className="h-40 animate-pulse rounded-lg bg-[var(--cmd-panel)]" />
      </div>
    </div>
  )
}
