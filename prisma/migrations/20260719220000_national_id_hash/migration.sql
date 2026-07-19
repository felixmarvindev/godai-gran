-- S8-04: National ID HMAC index for duplicate detection (ciphertext stays in national_id)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "national_id_hash" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "users_national_id_hash_key" ON "users"("national_id_hash");
