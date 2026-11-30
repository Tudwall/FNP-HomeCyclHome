/*
  Warnings:

  - You are about to drop the column `cycle_id` on the `intervention` table. All the data in the column will be lost.
  - You are about to drop the column `intervention_id` on the `intervention` table. All the data in the column will be lost.
  - You are about to drop the column `is_cancelled` on the `intervention` table. All the data in the column will be lost.
  - You are about to drop the column `duration` on the `job` table. All the data in the column will be lost.
  - You are about to drop the `interval_` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `address_id` to the `intervention` table without a default value. This is not possible if the table is not empty.
  - Added the required column `bike_id` to the `intervention` table without a default value. This is not possible if the table is not empty.
  - Added the required column `ends_at` to the `intervention` table without a default value. This is not possible if the table is not empty.
  - Added the required column `starts_at` to the `intervention` table without a default value. This is not possible if the table is not empty.
  - Added the required column `duration_minutes` to the `job` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "intervention" DROP CONSTRAINT "intervention_cycle_id_fkey";

-- DropForeignKey
ALTER TABLE "intervention" DROP CONSTRAINT "intervention_intervention_id_fkey";

-- AlterTable
ALTER TABLE "intervention" DROP COLUMN "cycle_id",
DROP COLUMN "intervention_id",
DROP COLUMN "is_cancelled",
ADD COLUMN     "address_id" INTEGER NOT NULL,
ADD COLUMN     "bike_id" INTEGER NOT NULL,
ADD COLUMN     "ends_at" TIMESTAMPTZ(6) NOT NULL,
ADD COLUMN     "starts_at" TIMESTAMPTZ(6) NOT NULL,
ALTER COLUMN "status" SET DEFAULT 'pending';

-- AlterTable
ALTER TABLE "job" DROP COLUMN "duration",
ADD COLUMN     "duration_minutes" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "payment" ALTER COLUMN "status" SET DEFAULT 'awaiting',
ALTER COLUMN "type" DROP NOT NULL;

-- DropTable
DROP TABLE "interval_";

-- AddForeignKey
ALTER TABLE "intervention" ADD CONSTRAINT "intervention_address_id_fkey" FOREIGN KEY ("address_id") REFERENCES "full_address"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "intervention" ADD CONSTRAINT "intervention_bike_id_fkey" FOREIGN KEY ("bike_id") REFERENCES "bike"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- CreateIndex
CREATE UNIQUE INDEX "intervention_mechanic_slot_key"
  ON "intervention" ("mechanic_id", "starts_at")
  WHERE "cancelled_on" IS NULL;

-- AddCheckConstraint
ALTER TABLE "intervention"
  ADD CONSTRAINT "intervention_ends_after_starts_check"
  CHECK ("ends_at" > "starts_at");