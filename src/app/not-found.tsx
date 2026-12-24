import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 mb-6 text-muted">The link may be old or mistyped.</p>
      <Link href="/today" className="btn btn-primary">
        Go to Today
      </Link>
    </main>
  );
}
