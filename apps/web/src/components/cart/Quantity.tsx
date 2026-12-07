import { LIMITS, type CartLine } from '@shop/shared';

const step =
  'flex h-10 w-10 cursor-pointer items-center justify-center text-ivory/85 transition-colors enabled:hover:text-gold disabled:cursor-default disabled:opacity-35';

/** − 1 + for a line of the cart. */
export function Quantity({
  line,
  busy,
  onChange,
}: {
  line: CartLine;
  busy: boolean;
  onChange: (quantity: number) => void;
}) {
  return (
    <div className="flex items-center border border-line-strong text-sm">
      <button
        type="button"
        className={step}
        aria-label={`One less ${line.title}`}
        disabled={busy || line.quantity <= 1}
        onClick={() => onChange(line.quantity - 1)}
      >
        −
      </button>
      <span className="w-6 text-center tabular-nums" aria-live="polite">
        {line.quantity}
      </span>
      <button
        type="button"
        className={step}
        aria-label={`One more ${line.title}`}
        disabled={busy || line.quantity >= LIMITS.maxCartQuantityPerItem}
        onClick={() => onChange(line.quantity + 1)}
      >
        +
      </button>
    </div>
  );
}
