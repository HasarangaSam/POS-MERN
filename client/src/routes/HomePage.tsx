export function HomePage() {
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <section className="w-full max-w-md rounded-lg border border-border bg-surface p-6 shadow-card">
        <p className="text-xs font-semibold tracking-wide text-primary-600 uppercase">
          Stationery POS
        </p>
        <h1 className="mt-1 text-xl font-semibold">Foundation ready</h1>
        <p className="mt-2 text-fg-muted">
          Design tokens, routing and tooling are in place. Login and the POS screen come next.
        </p>
      </section>
    </main>
  );
}
