-- S10-02: inbound WA media assets (image/audio)
CREATE TABLE "media_assets" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "msisdn" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "provider_event_id" TEXT NOT NULL,
    "provider_media_id" TEXT,
    "kind" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "object_key" TEXT NOT NULL,
    "url" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL,
    "reject_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "media_assets_provider_event_id_key" ON "media_assets"("provider_event_id");
CREATE INDEX "media_assets_user_id_idx" ON "media_assets"("user_id");
CREATE INDEX "media_assets_msisdn_idx" ON "media_assets"("msisdn");
CREATE INDEX "media_assets_status_idx" ON "media_assets"("status");

ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
