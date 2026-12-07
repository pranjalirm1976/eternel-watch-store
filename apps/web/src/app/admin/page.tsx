import Link from 'next/link';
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

  const a = data.attention;
  const todo = [
    [a.toShip, 'order', 'orders to send', '/admin/orders'],
    [a.openReturns, 'return or exchange', 'returns or exchanges open', '/admin/returns'],
    [
      a.manualRefunds,
      'Cash on Delivery refund to transfer',
      'Cash on Delivery refunds to transfer',
      '/admin/returns',
    ],
    [a.failedRefunds, 'refund failed', 'refunds failed (retry on the order)', '/admin/orders'],
    [a.pendingReviews, 'review to approve', 'reviews to approve', '/admin/reviews'],
  ] as const;
  const waiting = todo.filter(([count]) => count > 0);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Admin panel</h1>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Needs attention</h2>
        {waiting.length === 0 && a.lowStock.length === 0 && (
          <p className="text-sm opacity-70">Nothing waiting. All caught up.</p>
        )}
        <ul className="flex flex-col gap-1 text-sm">
          {waiting.map(([count, one, many, href]) => (
            <li key={many}>
              <Link href={href} className="underline underline-offset-4">
                {count} {count === 1 ? one : many}
              </Link>
            </li>
          ))}
        </ul>
        {a.lowStock.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer">
              {a.lowStock.length} version{a.lowStock.length === 1 ? '' : 's'} running low on stock
            </summary>
            <table className="mt-2 w-full text-left">
              <thead>
                <tr className="opacity-70">
                  <th className="font-normal">Product</th>
                  <th className="font-normal">Version</th>
                  <th className="text-right font-normal">Left</th>
                </tr>
              </thead>
              <tbody>
                {a.lowStock.map((v) => (
                  <tr key={v.variantId}>
                    <td>
                      <Link
                        href={`/admin/products/${v.productId}`}
                        className="underline underline-offset-4"
                      >
                        {v.productTitle}
                      </Link>
                    </td>
                    <td>{v.label || v.sku}</td>
                    <td className="text-right">
                      {v.stock === 0 ? 'Sold out' : `${v.stock} (alert at ${v.threshold})`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
        <Link href="/admin/analytics" className="text-sm underline underline-offset-4">
          Sales and downloads →
        </Link>
      </section>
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
