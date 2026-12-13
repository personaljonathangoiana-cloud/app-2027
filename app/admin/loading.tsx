export default function Loading() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => <div key={i} className="card h-32 animate-pulse" />)}
    </div>
  );
}
