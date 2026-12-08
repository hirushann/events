// Loading placeholders for host pages (each dashboard segment's loading.tsx re-exports one), so a page
// shows its shape at once instead of a frozen screen while the server reads the database.

export function PageSkeleton() {
  return (
    <div aria-busy="true" role="status" className="grid animate-pulse gap-4">
      <div className="h-8 w-56 rounded-lg bg-muted" />
      <div className="h-4 w-80 max-w-full rounded bg-muted" />
      <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-36 rounded-2xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

/** Under an event's header and tabs. */
export function TabSkeleton() {
  return (
    <div aria-busy="true" role="status" className="grid animate-pulse gap-3">
      <div className="h-24 rounded-2xl bg-muted" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-14 rounded-xl bg-muted" />
      ))}
    </div>
  );
}
