export default function Loading() {
  return (
    <div className="container-x py-14" aria-busy="true" aria-live="polite">
      <div className="skeleton h-3 w-32" />
      <div className="skeleton mt-6 h-12 w-3/4 max-w-xl" />
      <div className="skeleton mt-3 h-12 w-1/2 max-w-md" />
      <div className="skeleton mt-6 h-4 w-full max-w-lg" />
      <div className="skeleton mt-2 h-4 w-2/3 max-w-md" />
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card overflow-hidden">
            <div className="skeleton aspect-[16/10] w-full rounded-none" />
            <div className="p-5">
              <div className="skeleton h-5 w-2/3" />
              <div className="skeleton mt-3 h-3.5 w-full" />
              <div className="skeleton mt-2 h-3.5 w-5/6" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
