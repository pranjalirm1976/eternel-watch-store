import { formatPaise } from '@shop/shared';

export function Price({ paise, compareAt }: { paise: number; compareAt: number | null }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="font-semibold">{formatPaise(paise)}</span>
      {compareAt !== null && (
        <s className="text-sm opacity-60" aria-label="Original price">
          {formatPaise(compareAt)}
        </s>
      )}
    </span>
  );
}
