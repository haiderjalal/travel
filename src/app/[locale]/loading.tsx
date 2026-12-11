export default function LocaleLoading(): React.JSX.Element {
  return (
    <main aria-busy="true" className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
      <div className="max-w-2xl animate-pulse space-y-4" aria-hidden="true">
        <div className="h-4 w-1/3 rounded bg-border" />
        <div className="h-10 w-2/3 rounded bg-border" />
        <div className="h-4 w-full rounded bg-border" />
        <div className="h-4 w-5/6 rounded bg-border" />
      </div>
      <p className="sr-only">Loading</p>
    </main>
  );
}
