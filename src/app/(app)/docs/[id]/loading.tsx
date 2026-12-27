export default function DocumentLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading document">
      <div className="h-12 w-72 animate-pulse rounded-md bg-subtle" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-lg border border-border-subtle bg-surface lg:col-span-6" />
        <div className="h-96 animate-pulse rounded-lg border border-border-subtle bg-surface lg:col-span-6" />
      </div>
    </div>
  );
}
