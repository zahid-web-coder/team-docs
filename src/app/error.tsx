'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="login">
      <h1>This page could not load</h1>
      <p>Something went wrong on our side. Your saved documents are not affected.</p>
      <button className="button primary" onClick={reset}>Try again</button>
    </main>
  );
}
