export function LoadingSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Đang tải dữ liệu lịch công tác"
    >
      {/* KPI Shimmer Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="gov-card p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 flex-1">
                <div className="h-3.5 w-28 rounded-md skeleton-shimmer" />
                <div className="h-7 w-24 rounded-md skeleton-shimmer" />
              </div>
              <div className="h-11 w-11 rounded-full skeleton-shimmer shrink-0" />
            </div>
            <div className="h-2.5 w-full rounded-full skeleton-shimmer" />
          </div>
        ))}
      </div>

      {/* Filter & Matrix Table Shimmer */}
      <div className="gov-card p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="h-10 w-full sm:w-80 rounded-xl skeleton-shimmer" />
          <div className="flex items-center gap-3">
            <div className="h-10 w-44 rounded-xl skeleton-shimmer" />
            <div className="h-10 w-36 rounded-xl skeleton-shimmer" />
          </div>
        </div>

        <div className="border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 gap-px bg-slate-200/70 border-b border-slate-200">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="bg-slate-50 px-3.5 py-3.5">
                <div className="h-4 w-20 rounded skeleton-shimmer" />
              </div>
            ))}
          </div>
          {Array.from({ length: 6 }).map((_, rowIdx) => (
            <div
              key={rowIdx}
              className="grid grid-cols-7 gap-px bg-slate-100 border-b border-slate-200/70 last:border-b-0"
            >
              {Array.from({ length: 7 }).map((__, colIdx) => (
                <div key={colIdx} className="bg-white p-3.5 space-y-2">
                  <div className="h-3.5 w-full rounded skeleton-shimmer" />
                  <div className="h-3.5 w-4/5 rounded skeleton-shimmer" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
