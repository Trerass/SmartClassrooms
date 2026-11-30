import { PrismaClient, ClassroomStatus } from "@prisma/client";

const prisma = new PrismaClient();

const classrooms = [
  { id: "38-101", name: "Aula 38-101", buildingId: "38", floor: 1, capacity: 40, status: ClassroomStatus.OCCUPIED },
  { id: "38-102", name: "Aula 38-102", buildingId: "38", floor: 1, capacity: 35, status: ClassroomStatus.EMPTY },
  { id: "38-201", name: "Aula 38-201", buildingId: "38", floor: 2, capacity: 45, status: ClassroomStatus.OCCUPIED },
  { id: "38-202", name: "Aula 38-202", buildingId: "38", floor: 2, capacity: 50, status: ClassroomStatus.PARTIAL },
  { id: "38-301", name: "Aula 38-301", buildingId: "38", floor: 3, capacity: 30, status: ClassroomStatus.EMPTY },
  { id: "38-302", name: "Laboratorio 38-302", buildingId: "38", floor: 3, capacity: 25, status: ClassroomStatus.OCCUPIED }
];

async function main() {
  await prisma.building.upsert({
    where: { id: "38" },
    update: { name: "Bloque 38", floors: 3 },
    create: { id: "38", name: "Bloque 38", floors: 3 }
  });

  for (const classroom of classrooms) {
    await prisma.classroom.upsert({
      where: { id: classroom.id },
      update: classroom,
      create: classroom
    });
  }
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
