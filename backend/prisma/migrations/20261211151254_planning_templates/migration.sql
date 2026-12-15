-- AlterTable
ALTER TABLE "app_user" ADD COLUMN     "planning_template_id" INTEGER;

-- CreateTable
CREATE TABLE "planning_template" (
    "id" SERIAL NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "created_on" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_on" TIMESTAMP(6),

    CONSTRAINT "planning_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planning_period" (
    "id" SERIAL NOT NULL,
    "template_id" INTEGER NOT NULL,
    "day_of_week" SMALLINT NOT NULL,
    "start_minute" SMALLINT NOT NULL,
    "end_minute" SMALLINT NOT NULL,

    CONSTRAINT "planning_period_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "planning_template_label_key" ON "planning_template"("label");

-- CreateIndex
CREATE INDEX "planning_period_template_id_idx" ON "planning_period"("template_id");

-- AddForeignKey
ALTER TABLE "app_user" ADD CONSTRAINT "app_user_planning_template_id_fkey" FOREIGN KEY ("planning_template_id") REFERENCES "planning_template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planning_period" ADD CONSTRAINT "planning_period_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "planning_template"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "planning_period"
      ADD CONSTRAINT "planning_period_day_of_week_check"
          CHECK ("day_of_week" BETWEEN 1 AND 7),
      ADD CONSTRAINT "planning_period_minutes_check"
          CHECK ("start_minute" >= 0 AND "end_minute" <= 1440 AND "end_minute" >
  "start_minute");