-- Add nullable AES-256-GCM encrypted payload for viewing & copying access codes in staff dashboard.
ALTER TABLE "access_codes" ADD COLUMN "code_encrypted" TEXT;
