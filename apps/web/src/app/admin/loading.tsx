// Shown while the admin page fetches. Without a boundary this close to the page,
// Next.js reports "uncached data" and navigating to /admin blocks.
export default function AdminLoading() {
  return <p className="mx-auto w-full max-w-5xl px-5 py-10">Loading…</p>;
}
