-- CreateEnum
CREATE TYPE "ClassroomStatus" AS ENUM ('OCCUPIED', 'EMPTY', 'PARTIAL');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('IRREGULAR_OCCUPANCY', 'MISSED_CLASS', 'OVER_CAPACITY', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "AlertPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateTable
CREATE TABLE "Classroom" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "building" TEXT NOT NULL,
    "floor" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "status" "ClassroomStatus" NOT NULL DEFAULT 'EMPTY',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Classroom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OccupancyReading" (
    "id" TEXT NOT NULL,
    "classroomId" TEXT NOT NULL,
    "peopleCount" INTEGER NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "occupied" BOOLEAN NOT NULL,
    "source" TEXT NOT NULL,
    "frameId" TEXT,
    "detectedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OccupancyReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "classroomId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "ipAddress" TEXT,
    "lastSeenAt" TIMESTAMP(3),

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassSchedule" (
    "id" TEXT NOT NULL,
    "classroomId" TEXT NOT NULL,
    "courseName" TEXT NOT NULL,
    "professor" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startsAt" TEXT NOT NULL,
    "endsAt" TEXT NOT NULL,
    "expectedStudents" INTEGER NOT NULL,

    CONSTRAINT "ClassSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "classroomId" TEXT NOT NULL,
    "type" "AlertType" NOT NULL,
    "message" TEXT NOT NULL,
    "priority" "AlertPriority" NOT NULL,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OccupancyReading_classroomId_detectedAt_idx" ON "OccupancyReading"("classroomId", "detectedAt");

-- CreateIndex
CREATE INDEX "ClassSchedule_classroomId_weekday_idx" ON "ClassSchedule"("classroomId", "weekday");

-- CreateIndex
CREATE INDEX "Alert_classroomId_resolved_idx" ON "Alert"("classroomId", "resolved");

-- AddForeignKey
ALTER TABLE "OccupancyReading" ADD CONSTRAINT "OccupancyReading_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Classroom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Device" ADD CONSTRAINT "Device_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Classroom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassSchedule" ADD CONSTRAINT "ClassSchedule_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Classroom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Alert" ADD CONSTRAINT "Alert_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Classroom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
