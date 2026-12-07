import type { AdminShipment, OrderShipment } from '@shop/shared';
import { card, section } from '@/components/admin/use-load';
import { Button } from '@/components/ui/form';
import { when } from './OrderParts';

const isAdmin = (s: OrderShipment): s is AdminShipment => 'viaShiprocket' in s;

/** Parcels on their way, to the customer or back to the shop, with their tracking. */
export function Shipments({
  shipments,
  onRefresh,
  busy,
}: {
  shipments: OrderShipment[];
  /** Admin only: ask Shiprocket for the latest tracking now. */
  onRefresh?: (shipmentId: string) => void;
  busy?: boolean;
}) {
  if (!shipments.length) return null;
  return (
    <div className={section}>
      <h2 className="font-semibold">Delivery</h2>
      {shipments.map((s) => (
        <article key={s.id} className={`${card} flex flex-col gap-2`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="mr-auto font-medium">
              {s.type === 'RETURN' ? 'Return pickup' : s.forExchange ? 'Replacement' : 'Parcel'}
              {s.courierName && <> · {s.courierName}</>}
            </span>
            <span>{s.status}</span>
          </div>
          {s.awbCode && (
            <span>
              Tracking number <strong>{s.awbCode}</strong>
              {s.trackingUrl && (
                <>
                  {' · '}
                  <a
                    href={s.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4"
                  >
                    Track parcel
                  </a>
                </>
              )}
            </span>
          )}
          {s.deliveredAt && <span className="opacity-70">Delivered {when(s.deliveredAt)}</span>}
          {s.events.length > 0 && (
            <details>
              <summary className="cursor-pointer">Latest: {s.events[0]!.status}</summary>
              <ol className="mt-2 flex flex-col gap-1">
                {s.events.map((e) => (
                  <li key={`${e.status}-${e.at}`}>
                    {when(e.at)}: {e.status}
                    {e.location && <span className="opacity-70"> · {e.location}</span>}
                  </li>
                ))}
              </ol>
            </details>
          )}
          {isAdmin(s) && (s.labelUrl || (s.viaShiprocket && onRefresh)) && (
            <div className="flex flex-wrap gap-3">
              {s.labelUrl && (
                <a
                  href={s.labelUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4"
                >
                  Print label
                </a>
              )}
              {s.viaShiprocket && onRefresh && s.status !== 'CANCELLED' && (
                <Button variant="secondary" disabled={busy} onClick={() => onRefresh(s.id)}>
                  Refresh tracking
                </Button>
              )}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
