'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatPaise, type AdminAnalytics, type SalesTotals } from '@shop/shared';
import { AdminPage, card, section, useLoad } from '@/components/admin/use-load';
import { SalesChart } from '@/components/admin/SalesChart';
import { Alert, Button } from '@/components/ui/form';
import { downloadFile } from '@/lib/api-client';

const DAY_MS = 86_400_000;
/** Today in India, as YYYY-MM-DD. */
const istToday = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const shift = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

function presets() {
  const today = istToday();
  const monthStart = `${today.slice(0, 8)}01`;
  const lastMonthEnd = shift(monthStart, -1);
  return [
    { name: 'Last 7 days', from: shift(today, -6), to: today },
    { name: 'Last 30 days', from: shift(today, -29), to: today },
    { name: 'Last 90 days', from: shift(today, -89), to: today },
    { name: 'This month', from: monthStart, to: today },
    { name: 'Last month', from: `${lastMonthEnd.slice(0, 8)}01`, to: lastMonthEnd },
  ];
}

/** "▲ Up 12% on the previous period", in words as well as the arrow. */
function change(now: number, before: number) {
  if (before === 0)
    return now === 0 ? 'Same as the previous period' : 'None in the previous period';
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return 'Same as the previous period';
  return `${pct > 0 ? '▲ Up' : '▼ Down'} ${Math.abs(pct)}% on the previous period`;
}

function Tiles({ now, before }: { now: SalesTotals; before: SalesTotals }) {
  const rate = (t: SalesTotals) =>
    t.units ? Math.round((t.returnedUnits / t.units) * 1000) / 10 : 0;
  const tiles: [string, string, number, number, string?][] = [
    [
      'Net sales',
      formatPaise(now.netSalesPaise),
      now.netSalesPaise,
      before.netSalesPaise,
      `${formatPaise(now.salesPaise)} sales − ${formatPaise(now.refundsPaise)} refunds`,
    ],
    ['Orders', String(now.orders), now.orders, before.orders, `${now.units} items`],
    [
      'Average order',
      formatPaise(now.averageOrderPaise),
      now.averageOrderPaise,
      before.averageOrderPaise,
    ],
    ['New customers', String(now.newCustomers), now.newCustomers, before.newCustomers],
    [
      'Returned',
      `${rate(now)}%`,
      rate(now),
      rate(before),
      `${now.returnedUnits} of ${now.units} items`,
    ],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tiles.map(([name, value, a, b, note]) => (
        <div key={name} className={`${card} flex flex-col gap-1`}>
          <dt className="opacity-70">{name}</dt>
          <dd className="text-2xl font-semibold">{value}</dd>
          <dd className="text-xs">{change(a, b)}</dd>
          {note && <dd className="text-xs opacity-70">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr className="opacity-70">
          {head.map((h, i) => (
            <th key={h} className={`font-normal ${i ? 'text-right' : ''}`}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={String(r[0])}>
            {r.map((c, i) => (
              <td key={i} className={`py-1 ${i ? 'text-right' : ''}`}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function AnalyticsPage() {
  const [range, setRange] = useState(() => presets()[1]!);
  const query = `from=${range.from}&to=${range.to}`;
  const { data, problem, setProblem } = useLoad<AdminAnalytics>(`/admin/analytics?${query}`);
  const [busy, setBusy] = useState(false);

  async function download(kind: 'orders' | 'gst') {
    setBusy(true);
    setProblem('');
    try {
      await downloadFile(
        `/admin/reports/${kind}.csv?${query}`,
        `${kind}-${range.from}-to-${range.to}.csv`,
      );
    } catch (err) {
      setProblem((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <main className={AdminPage}>
      <h1 className="text-2xl font-semibold">Sales</h1>

      <div className="flex flex-wrap items-end gap-2">
        {presets().map((p) => (
          <Button
            key={p.name}
            variant={p.from === range.from && p.to === range.to ? 'primary' : 'secondary'}
            onClick={() => setRange(p)}
          >
            {p.name}
          </Button>
        ))}
        <label className="flex flex-col gap-1 text-sm">
          From
          <input
            type="date"
            value={range.from}
            max={range.to}
            onChange={(e) =>
              e.target.value && setRange((r) => ({ ...r, name: '', from: e.target.value }))
            }
            className="rounded-md border border-black/20 bg-transparent px-2 py-1.5 dark:border-white/25"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          To
          <input
            type="date"
            value={range.to}
            min={range.from}
            max={istToday()}
            onChange={(e) =>
              e.target.value && setRange((r) => ({ ...r, name: '', to: e.target.value }))
            }
            className="rounded-md border border-black/20 bg-transparent px-2 py-1.5 dark:border-white/25"
          />
        </label>
      </div>

      {problem && <Alert>{problem}</Alert>}
      {!data && !problem && <p>Loading…</p>}
      {data && (
        <>
          <p className="text-sm opacity-70">
            Orders placed {data.range.from} to {data.range.to} (India time), compared with{' '}
            {data.previous.from} to {data.previous.to}. Sales include GST, shipping and fees;
            cancelled and unpaid orders are left out.
          </p>
          <Tiles now={data.totals} before={data.previousTotals} />
          <SalesChart days={data.daily} />

          <div className={section}>
            <h2 className="font-semibold">Best sellers</h2>
            {data.topProducts.length === 0 ? (
              <p className="text-sm opacity-70">No sales in this period.</p>
            ) : (
              <Table
                head={['Product', 'Sold', 'Returned', 'Sales']}
                rows={data.topProducts.map((p) => [
                  p.title,
                  p.units,
                  p.returnedUnits,
                  formatPaise(p.salesPaise),
                ])}
              />
            )}
          </div>

          <div className={section}>
            <h2 className="font-semibold">By category</h2>
            <Table
              head={['Category', 'Sold', 'Sales']}
              rows={data.categories.map((c) => [c.name, c.units, formatPaise(c.salesPaise)])}
            />
            <h2 className="font-semibold">By payment</h2>
            <Table
              head={['Payment', 'Orders', 'Sales']}
              rows={data.payments.map((p) => [
                p.method === 'COD' ? 'Cash on Delivery' : 'Online (Razorpay)',
                p.orders,
                formatPaise(p.salesPaise),
              ])}
            />
            <p className="text-xs opacity-70">
              Product and category sales are the items as paid: GST in, coupon share out, without
              shipping.
            </p>
          </div>
        </>
      )}

      <div className={section}>
        <h2 className="font-semibold">Downloads for this period</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => void download('orders')}>
            Orders (CSV)
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => void download('gst')}>
            GST per item (CSV)
          </Button>
        </div>
        <p className="text-xs opacity-70">
          The GST file lists each item&apos;s taxable value and GST with the customer&apos;s state,
          for your accountant.{' '}
          <Link href="/admin/activity" className="underline">
            Activity log
          </Link>
        </p>
      </div>
    </main>
  );
}
