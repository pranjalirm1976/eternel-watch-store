import { defineConfig } from 'vitest/config';

// Integration tests use a separate database so they can wipe it freely.
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgresql://shop:shop@localhost:5434/shop_test';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    fileParallelism: false, // test files share one database
    // Tests get their own, fake-safe environment. They never use your real .env values.
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: testDatabaseUrl,
      DIRECT_URL: testDatabaseUrl,
      CORS_ORIGINS: 'http://localhost:3000',
      APP_URL: 'http://localhost:3000',
      JWT_ACCESS_SECRET: 'test-only-secret-test-only-secret-1234',
      COOKIE_DOMAIN: '',
      DEMO_MODE: 'false',
      COD_MAX_ORDER_PAISE: '5000000',
      RESEND_API_KEY: '',
      GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com',
      GOOGLE_CLIENT_SECRET: 'test-google-secret',
      CLOUDINARY_CLOUD_NAME: 'testcloud',
      CLOUDINARY_API_KEY: '123456',
      CLOUDINARY_API_SECRET: 'test-cloudinary-secret',
      RAZORPAY_KEY_ID: 'rzp_test_key',
      RAZORPAY_KEY_SECRET: 'test-key-secret',
      RAZORPAY_WEBHOOK_SECRET: 'test-webhook-secret',
      SHIPROCKET_EMAIL: 'api-user@example.com',
      SHIPROCKET_PASSWORD: 'test-shiprocket-password',
      SHIPROCKET_PICKUP_LOCATION: 'Primary',
      SHIPROCKET_WEBHOOK_TOKEN: 'test-courier-token',
      INTERNAL_API_KEY: 'test-internal-key-test-internal-key-1234',
      STORE_LEGAL_NAME: 'Watch Test Pvt Ltd',
      STORE_ADDRESS: '7 Warehouse Lane, Pune 411001',
      STORE_EMAIL: 'hello@example.com',
      RETURN_CONTACT_NAME: 'Watch Returns',
      RETURN_PHONE: '9123456780',
      RETURN_EMAIL: 'returns@example.com',
      RETURN_ADDRESS_LINE1: '7 Warehouse Lane',
      RETURN_CITY: 'Pune',
      RETURN_STATE: 'Maharashtra',
      RETURN_PINCODE: '411001',
    },
  },
});
