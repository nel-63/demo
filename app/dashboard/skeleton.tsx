// Squelettes de chargement : annoncent la forme de la page pendant que les données arrivent.
export function PageSkeleton({ cards = 3, rows = 5 }: { cards?: number; rows?: number }) {
  return (
    <div className="mx-auto max-w-7xl" role="status" aria-live="polite">
      <div className="skeleton h-32 w-full rounded-3xl" />
      {cards > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: cards }, (_, index) => (
            <div key={index} className="skeleton h-36 rounded-2xl" />
          ))}
        </div>
      )}
      <div className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="skeleton h-10 w-full" />
        ))}
      </div>
      <span className="sr-only">Chargement...</span>
    </div>
  );
}
