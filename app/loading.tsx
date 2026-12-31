export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 space-y-6 animate-pulse">
      <div className="h-4 w-32 rounded-full bg-paper-muted" />
      <div className="h-10 w-64 rounded-xl bg-paper-muted" />
      <div className="h-4 w-96 max-w-full rounded-full bg-paper-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 pt-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 rounded-2xl border border-ink/10 bg-paper-muted/60" />
        ))}
      </div>
      <div className="h-64 rounded-2xl border border-ink/10 bg-paper-muted/40" />
    </div>
  );
}
