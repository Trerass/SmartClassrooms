-- CreateTable
CREATE TABLE "Building" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "floors" INTEGER NOT NULL,

    CONSTRAINT "Building_pkey" PRIMARY KEY ("id")
);

-- Conserva los salones existentes: cada valor de "building" pasa a ser un bloque.
INSERT INTO "Building" ("id", "name", "floors")
SELECT "building", 'Bloque ' || "building", MAX("floor") FROM "Classroom" GROUP BY "building";

-- AlterTable
ALTER TABLE "Classroom" RENAME COLUMN "building" TO "buildingId";

-- AlterTable
ALTER TABLE "OccupancyReading" ADD COLUMN     "cleaning" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "security" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "slot" TEXT,
ADD COLUMN     "students" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "undetermined" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Classroom_buildingId_floor_idx" ON "Classroom"("buildingId", "floor");

-- CreateIndex
CREATE UNIQUE INDEX "OccupancyReading_classroomId_slot_key" ON "OccupancyReading"("classroomId", "slot");

-- AddForeignKey
ALTER TABLE "Classroom" ADD CONSTRAINT "Classroom_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
