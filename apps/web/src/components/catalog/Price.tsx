import { formatPaise } from '@shop/shared';

export function Price({ paise, compareAt }: { paise: number; compareAt: number | null }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
      <span className="text-ivory">{formatPaise(paise)}</span>
      {compareAt !== null && (
        <s className="text-sm text-mist" aria-label="Original price">
          {formatPaise(compareAt)}
        </s>
      )}
    </span>
  );
}
