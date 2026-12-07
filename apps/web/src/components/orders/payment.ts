import type { OrderDetail } from '@shop/shared';
import { STORE_NAME } from '@/config/store';
import { api } from '@/lib/api-client';

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

type RazorpayWindow = Window & {
  Razorpay?: new (options: object) => { open: () => void };
};

let loading: Promise<void> | null = null;

function loadRazorpay() {
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      loading = null; // allow another try
      reject(new Error('Could not load the payment window. Check your connection.'));
    };
    document.body.append(script);
  });
  return loading;
}

/**
 * Opens Razorpay's payment window for an unpaid order. Resolves once the customer has
 * paid AND our server has checked it, or when they close the window without paying.
 */
export async function payForOrder(order: OrderDetail): Promise<void> {
  const payment = order.payment;
  if (!payment) throw new Error('This order can no longer be paid');
  await loadRazorpay();
  const Razorpay = (window as RazorpayWindow).Razorpay!;
  await new Promise<void>((resolve, reject) => {
    new Razorpay({
      key: payment.keyId,
      order_id: payment.razorpayOrderId,
      amount: payment.amountPaise,
      currency: 'INR',
      name: STORE_NAME,
      description: order.orderNumber,
      prefill: { name: payment.name, email: payment.email, contact: payment.contact },
      // The browser's word is not enough: the server verifies the signature.
      handler: (proof: object) => {
        api(`/me/orders/${order.id}/verify`, { method: 'POST', body: proof }).then(
          () => resolve(),
          reject,
        );
      },
      modal: { ondismiss: () => resolve() },
    }).open();
  });
}
