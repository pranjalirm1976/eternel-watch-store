-- Returns and size exchanges (phase 7).
CREATE TYPE "ReturnType" AS ENUM ('REFUND', 'EXCHANGE');
ALTER TYPE "ReturnStatus" ADD VALUE 'EXCHANGED';
ALTER TYPE "ReturnStatus" ADD VALUE 'CANCELLED';

ALTER TABLE "return_requests"
  ADD COLUMN "type" "ReturnType" NOT NULL DEFAULT 'REFUND',
  ADD COLUMN "refundAmountPaise" INTEGER,
  ADD COLUMN "receivedAt" TIMESTAMP(3),
  ADD CONSTRAINT "return_requests_refund_amount_non_negative" CHECK ("refundAmountPaise" >= 0);

ALTER TABLE "return_items" ADD COLUMN "exchangeVariantId" UUID;
ALTER TABLE "return_items"
  ADD CONSTRAINT "return_items_exchangeVariantId_fkey" FOREIGN KEY ("exchangeVariantId")
  REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "refunds" ADD COLUMN "reference" TEXT;

-- At most one open return or exchange per order.
CREATE UNIQUE INDEX "return_requests_one_open_per_order" ON "return_requests"("orderId")
  WHERE "status" IN ('REQUESTED', 'APPROVED', 'PICKED_UP', 'RECEIVED');
