// Loading placeholders for host pages (each dashboard segment's loading.tsx re-exports one), so a page
// shows its shape at once instead of a frozen screen while the server reads the database.

const shell = { "aria-busy": true, role: "status" } as const;

export function PageSkeleton() {
  return (
    <div {...shell} className="grid animate-pulse gap-4">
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
    <div {...shell} className="grid animate-pulse gap-3">
      <div className="h-24 rounded-2xl bg-muted" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-14 rounded-xl bg-muted" />
      ))}
    </div>
  );
}

/** A toolbar and a table of rows: the guest list and Share. */
export function TableSkeleton() {
  return (
    <div {...shell} className="grid animate-pulse gap-4">
      <div className="flex flex-wrap gap-2">
        <div className="h-10 w-40 rounded-full bg-muted" />
        <div className="h-10 w-28 rounded-full bg-muted" />
        <div className="h-10 w-28 rounded-full bg-muted" />
      </div>
      <div className="h-10 rounded-lg bg-muted" />
      <div className="overflow-hidden rounded-2xl border">
        <div className="h-11 bg-muted" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4 border-t px-4 py-4">
            <div className="size-5 rounded bg-muted" />
            <div className="h-4 w-40 rounded bg-muted" />
            <div className="h-4 flex-1 rounded bg-muted" />
            <div className="h-6 w-24 rounded-full bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Sections of labelled fields: settings, the guest page editor, plans. */
export function FormSkeleton() {
  return (
    <div {...shell} className="grid animate-pulse gap-5">
      {[0, 1].map((s) => (
        <div key={s} className="grid gap-5 rounded-2xl border p-6">
          <div className="h-5 w-40 rounded bg-muted" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid max-w-lg gap-2">
              <div className="h-4 w-28 rounded bg-muted" />
              <div className="h-10 rounded-lg bg-muted" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Stat tiles over a board: RSVPs and seating. */
export function BoardSkeleton() {
  return (
    <div {...shell} className="grid animate-pulse gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="h-80 rounded-2xl bg-muted" />
    </div>
  );
}

/** The card designer: toolbar, side panels and the canvas. */
export function DesignerSkeleton() {
  return (
    <div {...shell} className="grid animate-pulse gap-2">
      <div className="h-12 rounded-xl bg-muted" />
      <div className="grid gap-3 xl:grid-cols-[16rem_1fr_19rem]">
        <div className="hidden h-[60vh] rounded-2xl bg-muted xl:block" />
        <div className="h-[60vh] rounded-2xl bg-muted" />
        <div className="hidden h-[60vh] rounded-2xl bg-muted xl:block" />
      </div>
    </div>
  );
}
