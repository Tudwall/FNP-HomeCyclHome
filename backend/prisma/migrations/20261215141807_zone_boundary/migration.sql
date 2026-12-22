/*
  Warnings:

  - You are about to drop the column `coordinates` on the `zone` table. All the data in the column will be lost.
  - You are about to drop the column `deleted_on` on the `zone` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[label]` on the table `zone` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `boundary` to the `zone` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
CREATE SEQUENCE zone_id_seq;
ALTER TABLE "zone" DROP COLUMN "coordinates",
DROP COLUMN "deleted_on",
ADD COLUMN     "boundary" geometry(Polygon, 4326) NOT NULL,
ALTER COLUMN "id" SET DEFAULT nextval('zone_id_seq'),
ALTER COLUMN "label" SET DATA TYPE VARCHAR(100);
ALTER SEQUENCE zone_id_seq OWNED BY "zone"."id";

-- CreateIndex
CREATE UNIQUE INDEX "zone_label_key" ON "zone"("label");

-- CreateIndex
CREATE INDEX "zone_boundary_idx" ON "zone" USING GIST ("boundary");

-- AddCheckConstraint
  ALTER TABLE "zone"
    ADD CONSTRAINT "zone_boundary_valid_check" CHECK (ST_IsValid("boundary"));
