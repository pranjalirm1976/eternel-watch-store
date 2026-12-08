import dotenv from 'dotenv';
import { z } from 'zod';

// Load apps/api/.env into process.env (does nothing in tests or on Render, where vars are set directly).
dotenv.config({ quiet: true });

/**
 * Every environment variable the API needs, with its type and rules.
 * If anything is missing or wrong, the server refuses to start and prints why.
 * That is much better than crashing later at 2 a.m. when the first payment comes in.
 */
const optionalString = z
  .string()
  .optional()
  .transform((v) => v || undefined);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// connection string'),

    CORS_ORIGINS: z
      .string()
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim().replace(/\/$/, ''))
          .filter(Boolean),
      )
      .pipe(z.array(z.url()).min(1)),

    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    // Signs login tokens. Anyone who has it can impersonate any user.
    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 random characters'),
    // Production: ".yourstore.com" so www. and api. share cookies. Leave empty locally.
    COOKIE_DOMAIN: z
      .string()
      .optional()
      .transform((v) => v || undefined),
    // The website's address, used to build links inside emails.
    APP_URL: z
      .url()
      .default('http://localhost:3000')
      .transform((v) => v.replace(/\/$/, '')),
    RESEND_API_KEY: z
      .string()
      .optional()
      .transform((v) => v || undefined),
    // Sign in with Google (Google Cloud → Credentials → OAuth client). Optional: without both,
    // the button is hidden.
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    EMAIL_FROM: z.string().default('Store <onboarding@resend.dev>'),

    // Image uploads. Optional: without them admins can still paste image links.
    CLOUDINARY_CLOUD_NAME: optionalString,
    CLOUDINARY_API_KEY: optionalString,
    CLOUDINARY_API_SECRET: optionalString,

    // Online payment (Razorpay → Settings → API Keys / Webhooks). Optional: without the
    // keys, checkout offers Cash on Delivery only.
    RAZORPAY_KEY_ID: optionalString,
    RAZORPAY_KEY_SECRET: optionalString,
    RAZORPAY_WEBHOOK_SECRET: optionalString,

    // A portfolio or demo store: every page says so, and orders of any value are placed
    // without payment. Never turn it on for a shop that really sells.
    DEMO_MODE: z
      .enum(['true', 'false', ''])
      .default('false')
      .transform((v) => v === 'true'),

    // Delivery charges, in paise (4900 = ₹49).
    SHIPPING_FEE_PAISE: z.coerce.number().int().min(0).default(4900),
    FREE_SHIPPING_ABOVE_PAISE: z.coerce.number().int().min(0).default(99900),
    COD_FEE_PAISE: z.coerce.number().int().min(0).default(3000),
    // Orders above this total must be paid online (5000000 = ₹50,000).
    COD_MAX_ORDER_PAISE: z.coerce.number().int().min(0).default(5_000_000),

    // Shipping through Shiprocket (Settings → API → create an API user; Settings → Pickup
    // Addresses for the location name). Optional: without them, admins type the courier and
    // tracking number by hand.
    SHIPROCKET_EMAIL: optionalString,
    SHIPROCKET_PASSWORD: optionalString,
    SHIPROCKET_PICKUP_LOCATION: optionalString,
    // The "security token" set on Shiprocket's webhook (Settings → API → Webhooks).
    SHIPROCKET_WEBHOOK_TOKEN: optionalString,
    // Parcel size for couriers: weight per item, and the box.
    PARCEL_WEIGHT_PER_ITEM_KG: z.coerce.number().positive().default(0.5),
    PARCEL_LENGTH_CM: z.coerce.number().min(0.5).default(30),
    PARCEL_BREADTH_CM: z.coerce.number().min(0.5).default(25),
    PARCEL_HEIGHT_CM: z.coerce.number().min(0.5).default(5),
    // Where returned parcels go, for return pickups booked through Shiprocket. Optional:
    // without it, the admin arranges the return courier or the customer sends it.
    RETURN_CONTACT_NAME: optionalString,
    RETURN_PHONE: optionalString.refine(
      (v) => !v || /^[6-9]\d{9}$/.test(v),
      'a 10-digit mobile number',
    ),
    RETURN_EMAIL: optionalString.refine(
      (v) => !v || z.email().safeParse(v).success,
      'an email address',
    ),
    RETURN_ADDRESS_LINE1: optionalString,
    RETURN_ADDRESS_LINE2: optionalString,
    RETURN_CITY: optionalString,
    RETURN_STATE: optionalString,
    // A secret shared with the web server (its INTERNAL_API_KEY too). Pages rendered on the
    // web server all come from one address; with this key they skip the per-address limit.
    INTERNAL_API_KEY: optionalString.refine((v) => !v || v.length >= 32, 'at least 32 characters'),
    // The business behind the shop, shown on the contact and policy pages (Razorpay checks
    // these). Required in production.
    STORE_LEGAL_NAME: optionalString,
    STORE_ADDRESS: optionalString,
    STORE_EMAIL: optionalString.refine(
      (v) => !v || z.email().safeParse(v).success,
      'an email address',
    ),
    STORE_PHONE: optionalString,
    STORE_GSTIN: optionalString.refine(
      (v) => !v || /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v),
      'a 15-character GSTIN',
    ),
    RETURN_PINCODE: optionalString.refine((v) => !v || /^\d{6}$/.test(v), 'a 6-digit pincode'),
  })
  .superRefine((value, ctx) => {
    if (value.DEMO_MODE) {
      // Pretend orders must never meet a real payment account or a real courier.
      if (value.RAZORPAY_KEY_ID && !value.RAZORPAY_KEY_ID.startsWith('rzp_test_')) {
        ctx.addIssue({
          code: 'custom',
          path: ['RAZORPAY_KEY_ID'],
          message: 'must be a test key (rzp_test_…) while DEMO_MODE is true',
        });
      }
      if (value.SHIPROCKET_EMAIL) {
        ctx.addIssue({
          code: 'custom',
          path: ['SHIPROCKET_EMAIL'],
          message: 'must be empty while DEMO_MODE is true: it books real couriers',
        });
      }
    }
    if (Boolean(value.GOOGLE_CLIENT_ID) !== Boolean(value.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_ID'],
        message: 'set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither',
      });
    }
    const shiprocket = [
      value.SHIPROCKET_EMAIL,
      value.SHIPROCKET_PASSWORD,
      value.SHIPROCKET_PICKUP_LOCATION,
    ];
    if (shiprocket.some(Boolean) && !shiprocket.every(Boolean)) {
      ctx.addIssue({
        code: 'custom',
        path: ['SHIPROCKET_EMAIL'],
        message:
          'set all of SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD and SHIPROCKET_PICKUP_LOCATION, or none',
      });
    }
    const returnAddress = [
      value.RETURN_CONTACT_NAME,
      value.RETURN_PHONE,
      value.RETURN_EMAIL,
      value.RETURN_ADDRESS_LINE1,
      value.RETURN_CITY,
      value.RETURN_STATE,
      value.RETURN_PINCODE,
    ];
    if (returnAddress.some(Boolean) && !returnAddress.every(Boolean)) {
      ctx.addIssue({
        code: 'custom',
        path: ['RETURN_ADDRESS_LINE1'],
        message: 'set every RETURN_ setting (RETURN_ADDRESS_LINE2 may stay empty), or none',
      });
    }
    if (value.NODE_ENV === 'production') {
      const need = (key: keyof typeof value, why = 'required in production') => {
        if (!value[key]) ctx.addIssue({ code: 'custom', path: [key], message: why });
      };
      need('RESEND_API_KEY');
      need('INTERNAL_API_KEY');
      need('STORE_LEGAL_NAME');
      need('STORE_ADDRESS');
      need('STORE_EMAIL');
      // Without the webhooks, a payment or delivery whose browser tab closed is never recorded.
      if (value.RAZORPAY_KEY_ID)
        need('RAZORPAY_WEBHOOK_SECRET', 'required when Razorpay is set up');
      if (value.SHIPROCKET_EMAIL)
        need('SHIPROCKET_WEBHOOK_TOKEN', 'required when Shiprocket is set up');
      if (!value.APP_URL.startsWith('https://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['APP_URL'],
          message: 'must start with https:// in production',
        });
      }
      if (value.CORS_ORIGINS.some((o) => !o.startsWith('https://'))) {
        ctx.addIssue({
          code: 'custom',
          path: ['CORS_ORIGINS'],
          message: 'every origin must start with https:// in production',
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Logger isn't set up yet (it needs these values), so plain stderr is correct here.
  process.stderr.write(
    `\n❌ Invalid environment variables:\n${z.prettifyError(parsed.error)}\n\n` +
      `Copy apps/api/.env.example to apps/api/.env and fill it in.\n\n`,
  );
  process.exit(1);
}

export const env = parsed.data;

/** The database columns hold up to about ₹2.1 crore, so orders stop at ₹2 crore. */
export const MAX_ORDER_PAISE = 2_000_000_000;

/** What checkout charges and allows. A demo order has no payment, so no fee and no COD limit. */
export const checkoutRules = {
  shippingFeePaise: env.SHIPPING_FEE_PAISE,
  freeShippingAbovePaise: env.FREE_SHIPPING_ABOVE_PAISE,
  codFeePaise: env.DEMO_MODE ? 0 : env.COD_FEE_PAISE,
  codMaxPaise: env.DEMO_MODE ? MAX_ORDER_PAISE : env.COD_MAX_ORDER_PAISE,
};

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
