-- Two-step login for admins: a short code by email, with a limited number of guesses.
ALTER TYPE "AuthTokenType" ADD VALUE 'ADMIN_LOGIN';
ALTER TABLE "auth_tokens" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
