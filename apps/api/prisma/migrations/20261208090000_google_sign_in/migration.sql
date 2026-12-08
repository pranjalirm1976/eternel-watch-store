-- Sign in with Google: Google's permanent id for the person (their email address can change).
ALTER TABLE "users" ADD COLUMN "googleId" TEXT;
CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");
