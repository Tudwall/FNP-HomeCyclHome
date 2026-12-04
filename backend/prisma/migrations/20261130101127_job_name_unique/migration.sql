/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `job` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "job_name_key" ON "job"("name");
