export function PageSkeleton() {
  return (
    <div className="pb-20" aria-busy="true" aria-label="Loading">
      <div className="mb-8 space-y-3">
        <div className="h-3 w-28 rounded-full bg-muted" />
        <div className="h-8 w-72 max-w-full rounded-lg bg-muted" />
        <div className="h-3.5 w-96 max-w-full rounded-full bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className={index === 2 ? "col-span-2 h-[132px] rounded-2xl bg-muted/70 md:col-span-1" : "h-[132px] rounded-2xl bg-muted/70"}
          />
        ))}
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="h-[286px] rounded-2xl bg-muted/60" />
        ))}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]">
        <div className="h-[380px] rounded-2xl bg-muted/60" />
        <div className="h-[300px] rounded-2xl bg-muted/60" />
      </div>
    </div>
  );
}
