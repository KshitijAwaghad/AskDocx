export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-16 w-64 animate-pulse rounded-md bg-subtle" />
      <div className="h-24 animate-pulse rounded-lg border border-border-subtle bg-surface" />
      <div className="h-48 animate-pulse rounded-lg border border-border-subtle bg-surface" />
    </div>
  );
}
