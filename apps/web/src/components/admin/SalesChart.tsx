'use client';

import { useState } from 'react';
import { formatPaise } from '@shop/shared';

type Day = { date: string; orders: number; salesPaise: number };

/** Checked against white and #0a0a0a surfaces with the palette validator. */
const BAR = '#3B82F6';
const H = 200;
const AXIS = 56; // room for the y labels
const W = 720;

export const compactRupees = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(paise / 100);

const dayName = (date: string, long = false) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(long ? { weekday: 'short', year: 'numeric' } : {}),
    timeZone: 'UTC',
  });

/** A round top for the scale: 1, 2, 2.5 or 5 times a power of ten. */
function niceMax(value: number) {
  if (value <= 0) return 100_00;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= value)!;
  return step * power;
}

/** Sales per day: one bar a day, hover for the figures, and the same numbers as a table. */
export function SalesChart({ days }: { days: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = niceMax(Math.max(...days.map((d) => d.salesPaise)));
  const slot = (W - AXIS) / days.length;
  const barWidth = Math.max(1, Math.min(slot - 2, 28)); // 2px gap between bars
  const y = (paise: number) => H - (paise / top) * (H - 12);
  const shown = hover === null ? null : days[hover];
  const ticks = [0, top / 2, top];
  const labelEvery = Math.ceil(days.length / 6);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm font-medium">Sales per day</figcaption>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H + 24}`}
          className="w-full"
          role="img"
          aria-label={`Sales per day from ${dayName(days[0]!.date)} to ${dayName(days.at(-1)!.date)}`}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={AXIS}
                x2={W}
                y1={y(t)}
                y2={y(t)}
                stroke="currentColor"
                strokeOpacity={0.12}
              />
              <text
                x={AXIS - 8}
                y={y(t) + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
                fillOpacity={0.7}
              >
                {compactRupees(t)}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = AXIS + i * slot + (slot - barWidth) / 2;
            const h = H - y(d.salesPaise);
            const r = Math.min(4, barWidth / 2, h);
            return (
              <g key={d.date}>
                {h > 0 && (
                  <path
                    d={`M${x},${H} V${H - h + r} Q${x},${H - h} ${x + r},${H - h} H${x + barWidth - r} Q${x + barWidth},${H - h} ${x + barWidth},${H - h + r} V${H} Z`}
                    fill={BAR}
                    fillOpacity={hover === null || hover === i ? 1 : 0.45}
                  />
                )}
                {(i % labelEvery === 0 || i === days.length - 1) && (
                  <text
                    x={AXIS + i * slot + slot / 2}
                    y={H + 16}
                    textAnchor={i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle'}
                    fontSize={11}
                    fill="currentColor"
                    fillOpacity={0.7}
                  >
                    {dayName(d.date)}
                  </text>
                )}
                {/* The whole column is the hover target, not just the bar. */}
                <rect
                  x={AXIS + i * slot}
                  y={0}
                  width={slot}
                  height={H}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                />
              </g>
            );
          })}
        </svg>
        {shown && (
          <div
            className="pointer-events-none absolute top-0 rounded-md whitespace-nowrap border border-black/15 bg-background px-3 py-2 text-xs shadow dark:border-white/20"
            style={{
              left: `${((AXIS + hover! * slot + slot / 2) / W) * 100}%`,
              transform:
                hover! > days.length / 2 ? 'translateX(calc(-100% - 8px))' : 'translateX(8px)',
            }}
          >
            <div className="font-medium">{dayName(shown.date, true)}</div>
            <div>{formatPaise(shown.salesPaise)}</div>
            <div className="opacity-70">
              {shown.orders} order{shown.orders === 1 ? '' : 's'}
            </div>
          </div>
        )}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer">Show as a table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="opacity-70">
              <th className="font-normal">Day</th>
              <th className="text-right font-normal">Orders</th>
              <th className="text-right font-normal">Sales</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <td>{dayName(d.date, true)}</td>
                <td className="text-right">{d.orders}</td>
                <td className="text-right">{formatPaise(d.salesPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
