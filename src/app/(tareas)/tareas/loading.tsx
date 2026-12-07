export default function TareasLoading() {
  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="h-9 w-64 animate-pulse rounded bg-[var(--cmd-panel-hover)]" />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-lg bg-[var(--cmd-panel)]" />
        ))}
      </div>
    </div>
  )
}
