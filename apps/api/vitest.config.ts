import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    // Tests get their own, fake-safe environment. They never read your real .env file.
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgresql://shop:shop@localhost:5433/shop_test',
      CORS_ORIGINS: 'http://localhost:3000',
    },
  },
});
