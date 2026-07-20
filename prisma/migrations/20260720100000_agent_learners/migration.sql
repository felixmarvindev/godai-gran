-- S10-04: field agent ↔ learner cohort
CREATE TABLE "agent_learners" (
    "id" TEXT NOT NULL,
    "agent_id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "agent_learners_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "agent_learners_agent_id_learner_id_key" ON "agent_learners"("agent_id", "learner_id");
CREATE INDEX "agent_learners_agent_id_active_idx" ON "agent_learners"("agent_id", "active");
CREATE INDEX "agent_learners_learner_id_idx" ON "agent_learners"("learner_id");

ALTER TABLE "agent_learners" ADD CONSTRAINT "agent_learners_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "agent_learners" ADD CONSTRAINT "agent_learners_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
