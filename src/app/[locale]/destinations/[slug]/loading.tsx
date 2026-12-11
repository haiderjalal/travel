export default function DestinationDetailLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
      <div className="animate-pulse space-y-6" aria-hidden="true">
        <div className="h-10 w-1/2 rounded bg-border" />
        <div className="h-4 w-1/4 rounded bg-border" />
        <div className="h-4 w-2/3 rounded bg-border" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-32 rounded-lg bg-border" />
          <div className="h-32 rounded-lg bg-border" />
        </div>
      </div>
      <p className="sr-only">Loading</p>
    </main>
  );
}
