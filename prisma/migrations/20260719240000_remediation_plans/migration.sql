-- S9-05 remediation recap → supervised retest
CREATE TYPE "RemediationStatus" AS ENUM ('pending_recap', 'retest_unlocked', 'passed', 'failed', 'admin_cleared');

ALTER TABLE "quiz_attempts" ADD COLUMN "answers_json" JSONB;

CREATE TABLE "remediation_plans" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "quiz_id" TEXT NOT NULL,
    "course_id" TEXT NOT NULL,
    "week_number" INTEGER NOT NULL,
    "status" "RemediationStatus" NOT NULL DEFAULT 'pending_recap',
    "missed_question_ids_json" JSONB NOT NULL,
    "recap_lesson_ids_json" JSONB NOT NULL,
    "confirmed_lesson_ids_json" JSONB NOT NULL DEFAULT '[]',
    "unlocked_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "remediation_plans_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "remediation_plans_user_id_quiz_id_key" ON "remediation_plans"("user_id", "quiz_id");
CREATE INDEX "remediation_plans_user_id_idx" ON "remediation_plans"("user_id");
CREATE INDEX "remediation_plans_status_idx" ON "remediation_plans"("status");
CREATE INDEX "remediation_plans_course_id_week_number_idx" ON "remediation_plans"("course_id", "week_number");

ALTER TABLE "remediation_plans" ADD CONSTRAINT "remediation_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "remediation_plans" ADD CONSTRAINT "remediation_plans_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
