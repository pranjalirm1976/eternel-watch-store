-- Watch specifications, and 18% GST for new products. Existing products keep their rate.
ALTER TABLE "products"
  ADD COLUMN "movement" TEXT,
  ADD COLUMN "caseMaterial" TEXT,
  ADD COLUMN "strapMaterial" TEXT,
  ADD COLUMN "crystal" TEXT,
  ADD COLUMN "waterResistanceM" INTEGER,
  ADD COLUMN "warrantyMonths" INTEGER,
  ALTER COLUMN "gstRate" SET DEFAULT 18;

ALTER TABLE "products"
  ADD CONSTRAINT "products_waterResistanceM_positive" CHECK ("waterResistanceM" > 0),
  ADD CONSTRAINT "products_warrantyMonths_positive" CHECK ("warrantyMonths" > 0);
