-- Admin picks which categories get a hero slide on the homepage (ordered by sortOrder).
ALTER TABLE "categories" ADD COLUMN     "showOnHome" BOOLEAN NOT NULL DEFAULT false;
