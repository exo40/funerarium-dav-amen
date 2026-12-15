export default function Loading() {
  return (
    <div className="animate-pulse space-y-5" role="status" aria-label="Chargement">
      <div className="h-9 w-64 rounded-lg bg-[var(--c-line)]" />
      <div className="h-4 w-80 rounded bg-gray-200" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl bg-gray-200" />)}
      </div>
      <div className="h-64 rounded-2xl bg-gray-200" />
    </div>
  );
}
