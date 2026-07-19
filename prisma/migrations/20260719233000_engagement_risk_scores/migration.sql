-- S9-02 engagement risk scores
CREATE TYPE "EngagementRiskLevel" AS ENUM ('low', 'medium', 'high');

CREATE TABLE "engagement_risk_scores" (
    "id" TEXT NOT NULL,
    "enrolment_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "level" "EngagementRiskLevel" NOT NULL,
    "score" INTEGER NOT NULL,
    "factors_json" JSONB NOT NULL,
    "signals_json" JSONB NOT NULL,
    "scored_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "engagement_risk_scores_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "engagement_risk_scores_enrolment_id_key" ON "engagement_risk_scores"("enrolment_id");
CREATE INDEX "engagement_risk_scores_user_id_idx" ON "engagement_risk_scores"("user_id");
CREATE INDEX "engagement_risk_scores_level_idx" ON "engagement_risk_scores"("level");
CREATE INDEX "engagement_risk_scores_scored_at_idx" ON "engagement_risk_scores"("scored_at");

ALTER TABLE "engagement_risk_scores" ADD CONSTRAINT "engagement_risk_scores_enrolment_id_fkey" FOREIGN KEY ("enrolment_id") REFERENCES "enrolments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "engagement_risk_scores" ADD CONSTRAINT "engagement_risk_scores_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
