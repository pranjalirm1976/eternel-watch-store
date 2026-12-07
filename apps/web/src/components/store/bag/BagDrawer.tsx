'use client';

// The cart drawer (DESIGN.md, "Cart drawer"): slides in from the right over a darkened, blurred
// page. It only shows and changes the cart through the existing CartProvider; prices, GST and
// totals all come from the API.
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useEffect,
  useRef,
  useState,
  Suspense,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { formatPaise, LIMITS, type CartLine } from '@shop/shared';
import { useCart } from '@/components/cart/CartProvider';
import { ArrowRightIcon, BinIcon, CloseIcon } from '../icons';

interface BagDrawerState {
  open: boolean;
  show: () => void;
  hide: () => void;
}

const BagDrawerContext = createContext<BagDrawerState | null>(null);

/** Null outside the shop pages (e.g. Admin), where there is no drawer. */
export const useBagDrawer = () => useContext(BagDrawerContext);

/** Holds whether the drawer is open, and draws it. Wraps the shop pages. */
export function BagDrawerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const hide = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ open, show, hide }), [open, show, hide]);

  return (
    <BagDrawerContext value={value}>
      {children}
      {/* Reading the address must wait inside Suspense, so the pages can still be prerendered. */}
      <Suspense fallback={null}>
        <CloseOnNavigate close={hide} />
      </Suspense>
      <BagDrawer open={open} onClose={hide} />
    </BagDrawerContext>
  );
}

/** Going to another page (e.g. Checkout) closes the drawer. */
function CloseOnNavigate({ close }: { close: () => void }) {
  const pathname = usePathname();
  useEffect(() => close(), [pathname, close]);
  return null;
}

const ease = [0.2, 0.8, 0.2, 1] as const;

function BagDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reduced = useReducedMotion() ?? false;
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // While open: Escape closes, the page behind does not scroll, and focus goes back to where it
  // was (the bag button) afterwards.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      before?.focus();
    };
  }, [open, onClose]);

  // Keep Tab inside the drawer.
  const trapTab = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !panel.current) return;
    const items = panel.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100]" data-lenis-prevent>
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-[3px]"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease }}
            aria-hidden="true"
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bag-title"
            onKeyDown={trapTab}
            className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-ink-raised text-warm-white shadow-2xl sm:w-[420px]"
            initial={reduced ? { opacity: 0 } : { x: '100%' }}
            animate={reduced ? { opacity: 1 } : { x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.35, ease }}
          >
            <BagContents onClose={onClose} closeButton={closeButton} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function BagContents({
  onClose,
  closeButton,
}: {
  onClose: () => void;
  closeButton: React.RefObject<HTMLButtonElement | null>;
}) {
  const { cart, problem, setQuantity, remove } = useCart();
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const count = cart?.itemCount ?? 0;

  function run(change: Promise<void>) {
    setFailure('');
    setBusy(true);
    change.catch((err: Error) => setFailure(err.message)).finally(() => setBusy(false));
  }

  const blocked = cart?.lines.some((l) => l.problem) ?? false;
  const delivery = cart?.delivery;

  return (
    <>
      <header className="flex items-center justify-between border-b border-line px-6 py-5">
        <h2 id="bag-title" className="font-heading text-2xl text-champagne">
          Your Cart ({count})
        </h2>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label="Close cart"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-warm-white/80 transition-colors hover:text-champagne"
        >
          <CloseIcon />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {(failure || problem) && (
          <p
            role="alert"
            className="mb-3 rounded-[4px] border border-error/40 px-3 py-2 text-sm text-error"
          >
            {failure || problem}
          </p>
        )}
        {cart === null && !problem && <p className="text-sm text-mute">Loading…</p>}
        {cart?.lines.length === 0 && (
          <div className="flex flex-col items-start gap-4 py-10">
            <p className="text-warm-white/85">Your cart is empty.</p>
            <Link
              href="/products"
              onClick={onClose}
              className="text-sm text-champagne underline underline-offset-4"
            >
              Browse the collection
            </Link>
          </div>
        )}
        <ul className="flex flex-col divide-y divide-line">
          {cart?.lines.map((line) => (
            <Line
              key={line.variantId}
              line={line}
              busy={busy}
              onOpen={onClose}
              onQuantity={(n) => run(setQuantity(line.variantId, n))}
              onRemove={() => run(remove(line.variantId))}
            />
          ))}
        </ul>
      </div>

      {cart && cart.lines.length > 0 && (
        <footer className="border-t border-line px-6 py-5">
          <dl className="flex flex-col gap-1.5 text-sm">
            <Row label="Subtotal" value={formatPaise(cart.subtotalPaise)} />
            {cart.discountPaise > 0 && (
              <Row label="Discount" value={`− ${formatPaise(cart.discountPaise)}`} />
            )}
            <Row label="GST" value={formatPaise(cart.taxPaise)} />
            <Row label="Total" value={formatPaise(cart.totalPaise)} strong />
          </dl>
          <p className="mt-2 text-xs text-mute">
            {delivery && delivery.remainingForFreeShippingPaise > 0
              ? `Shipping is added at checkout. Add ${formatPaise(delivery.remainingForFreeShippingPaise)} more for free shipping.`
              : delivery
                ? 'Free shipping on this order.'
                : 'Shipping is worked out at checkout.'}
          </p>
          {blocked && (
            <p className="mt-2 text-xs text-error">Fix the items marked above to check out.</p>
          )}
          <Link
            href="/checkout"
            aria-disabled={blocked}
            onClick={(e) => blocked && e.preventDefault()}
            className={`mt-4 flex w-full items-center justify-center gap-3 rounded-[4px] bg-gold px-6 py-3 text-sm font-medium text-ink-black transition-colors hover:bg-champagne ${blocked ? 'pointer-events-none opacity-50' : ''}`}
          >
            Checkout <ArrowRightIcon />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="mt-3 w-full cursor-pointer py-2 text-sm text-warm-white/80 transition-colors hover:text-champagne"
          >
            Continue Shopping
          </button>
        </footer>
      )}
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={`flex justify-between ${strong ? 'mt-1 border-t border-line pt-2 text-base font-medium text-champagne' : 'text-warm-white/85'}`}
    >
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function Line({
  line,
  busy,
  onOpen,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  busy: boolean;
  onOpen: () => void;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const stepper =
    'flex h-8 w-8 cursor-pointer items-center justify-center text-warm-white/85 transition-colors hover:text-champagne disabled:cursor-default disabled:opacity-35';
  return (
    <li className="flex gap-4 py-4">
      <Link
        href={`/products/${line.productSlug}`}
        onClick={onOpen}
        className="h-24 w-20 shrink-0 overflow-hidden rounded-[4px] bg-ink-black"
        tabIndex={-1}
        aria-hidden="true"
      >
        {line.imageUrl && (
          // A plain <img>: product photos may come from any link an admin pastes.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={line.imageUrl} alt="" className="h-full w-full object-contain p-1" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/products/${line.productSlug}`}
            onClick={onOpen}
            className="font-medium text-warm-white hover:text-champagne"
          >
            {line.title}
          </Link>
          <span className="shrink-0 tabular-nums">{formatPaise(line.lineSubtotalPaise)}</span>
        </div>
        {line.variantLabel && <span className="text-mute">{line.variantLabel}</span>}
        <span className="text-mute">{formatPaise(line.unitPricePaise)} each</span>
        {line.problem && <span className="text-error">{line.problem}</span>}
        <div className="mt-1 flex items-center justify-between">
          <div className="flex items-center rounded-full border border-line">
            <button
              type="button"
              className={stepper}
              aria-label={`One less ${line.title}`}
              disabled={busy || line.quantity <= 1}
              onClick={() => onQuantity(line.quantity - 1)}
            >
              −
            </button>
            <span className="w-6 text-center tabular-nums" aria-live="polite">
              {line.quantity}
            </span>
            <button
              type="button"
              className={stepper}
              aria-label={`One more ${line.title}`}
              disabled={busy || line.quantity >= LIMITS.maxCartQuantityPerItem}
              onClick={() => onQuantity(line.quantity + 1)}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="flex h-8 w-8 cursor-pointer items-center justify-center text-warm-white/70 transition-colors hover:text-error disabled:opacity-35"
            aria-label={`Remove ${line.title}`}
            disabled={busy}
            onClick={onRemove}
          >
            <BinIcon />
          </button>
        </div>
      </div>
    </li>
  );
}
