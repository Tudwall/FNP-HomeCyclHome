/*
  Warnings:

  - You are about to drop the column `zone_id` on the `full_address` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "full_address" DROP CONSTRAINT "full_address_zone_id_fkey";

-- AlterTable
ALTER TABLE "full_address" DROP COLUMN "zone_id",
ADD COLUMN     "location" geometry(Point, 4326);

-- CreateIndex
CREATE INDEX "full_address_location_idx" ON "full_address" USING GIST ("location");
