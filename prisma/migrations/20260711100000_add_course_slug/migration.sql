-- AlterTable
ALTER TABLE "courses" ADD COLUMN "slug" TEXT;

-- Backfill existing courses (pilot avocado course)
UPDATE "courses"
SET "slug" = 'avocado-farming'
WHERE "slug" IS NULL AND "title" = 'Commercial Avocado Farming';

UPDATE "courses"
SET "slug" = 'course-' || "id"
WHERE "slug" IS NULL;

-- Make required + unique
ALTER TABLE "courses" ALTER COLUMN "slug" SET NOT NULL;

CREATE UNIQUE INDEX "courses_slug_key" ON "courses"("slug");
