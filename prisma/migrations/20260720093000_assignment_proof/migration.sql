-- S10-03: assignment proof status + media link
ALTER TABLE "assignments" ADD COLUMN "proof_status" TEXT NOT NULL DEFAULT 'none';
ALTER TABLE "assignments" ADD COLUMN "proof_reviewed_at" TIMESTAMP(3);
ALTER TABLE "assignments" ADD COLUMN "proof_reviewed_by" TEXT;
ALTER TABLE "assignments" ADD COLUMN "proof_review_note" TEXT;

CREATE INDEX "assignments_proof_status_idx" ON "assignments"("proof_status");

ALTER TABLE "media_assets" ADD COLUMN "assignment_id" TEXT;

CREATE INDEX "media_assets_assignment_id_idx" ON "media_assets"("assignment_id");

ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
