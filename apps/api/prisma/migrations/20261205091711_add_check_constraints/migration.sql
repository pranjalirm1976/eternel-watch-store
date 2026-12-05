-- Database-level safety rules. Prisma's schema language can't express CHECK constraints,
-- so we add them by hand. They are the LAST line of defence: even if application code has
-- a bug, PostgreSQL refuses to store impossible data (e.g. negative stock = overselling).

-- Catalog
ALTER TABLE "product_variants"
  ADD CONSTRAINT "product_variants_stock_non_negative"        CHECK ("stock" >= 0),
  ADD CONSTRAINT "product_variants_price_positive"            CHECK ("pricePaise" > 0),
  ADD CONSTRAINT "product_variants_compare_at_non_negative"   CHECK ("compareAtPricePaise" IS NULL OR "compareAtPricePaise" >= 0),
  ADD CONSTRAINT "product_variants_weight_positive"           CHECK ("weightGrams" > 0),
  ADD CONSTRAINT "product_variants_low_stock_non_negative"    CHECK ("lowStockThreshold" >= 0);

ALTER TABLE "products"
  ADD CONSTRAINT "products_gst_rate_range"                    CHECK ("gstRate" BETWEEN 0 AND 40);

ALTER TABLE "product_colors"
  ADD CONSTRAINT "product_colors_hex_format"                  CHECK ("hexCode" IS NULL OR "hexCode" ~ '^#[0-9A-Fa-f]{6}$');

ALTER TABLE "reviews"
  ADD CONSTRAINT "reviews_rating_range"                       CHECK ("rating" BETWEEN 1 AND 5);

-- Cart & coupons
ALTER TABLE "cart_items"
  ADD CONSTRAINT "cart_items_quantity_positive"               CHECK ("quantity" > 0);

ALTER TABLE "coupons"
  ADD CONSTRAINT "coupons_value_positive"                     CHECK ("value" > 0),
  ADD CONSTRAINT "coupons_percent_max_100"                    CHECK ("type" <> 'PERCENT' OR "value" <= 100),
  ADD CONSTRAINT "coupons_used_count_non_negative"            CHECK ("usedCount" >= 0),
  ADD CONSTRAINT "coupons_dates_ordered"                      CHECK ("startsAt" IS NULL OR "endsAt" IS NULL OR "startsAt" < "endsAt");

-- Orders & money
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_amounts_non_negative" CHECK (
    "subtotalPaise" >= 0 AND "discountPaise" >= 0 AND "shippingPaise" >= 0 AND
    "codFeePaise" >= 0 AND "taxPaise" >= 0 AND "totalPaise" >= 0
  ),
  ADD CONSTRAINT "orders_total_matches" CHECK (
    "totalPaise" = "subtotalPaise" - "discountPaise" + "shippingPaise" + "codFeePaise" + "taxPaise"
  );

ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_quantity_positive"              CHECK ("quantity" > 0),
  ADD CONSTRAINT "order_items_amounts_non_negative"           CHECK ("unitPricePaise" >= 0 AND "taxPaise" >= 0 AND "lineSubtotalPaise" >= 0);

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_positive"                   CHECK ("amountPaise" > 0);

ALTER TABLE "refunds"
  ADD CONSTRAINT "refunds_amount_positive"                    CHECK ("amountPaise" > 0);

ALTER TABLE "return_items"
  ADD CONSTRAINT "return_items_quantity_positive"             CHECK ("quantity" > 0);
