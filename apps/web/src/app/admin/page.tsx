import type { AdminOverview } from '@shop/shared';
import { requireUser, serverApi } from '@/lib/server-auth';

// Same Next.js app, same API as the storefront. The API rejects non-admins with 403.

export default async function AdminHomePage() {
  // Pages render alongside their layout, so check the session here too before fetching.
  const user = await requireUser('/admin');
  if (user.role !== 'ADMIN') return null; // the layout redirects

  const { data } = await serverApi<AdminOverview>('/admin/overview');
  const stats = [
    ['Customers', data.customers],
    ['Verified customers', data.verifiedCustomers],
    ['Products', data.products],
    ['Orders', data.orders],
    ['Reviews to approve', data.pendingReviews],
  ] as const;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Admin panel</h1>
      <dl className="grid grid-cols-2 gap-3">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-black/10 p-4 dark:border-white/15">
            <dt className="text-sm opacity-70">{label}</dt>
            <dd className="text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </main>
  );
}
