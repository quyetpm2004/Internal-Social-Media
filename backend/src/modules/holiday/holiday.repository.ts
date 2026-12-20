import prisma from "@/shared/utils/prisma";

export function findBetween(from: Date, to: Date) {
  return prisma.holiday.findMany({
    where: { date: { gte: from, lte: to } },
    orderBy: { date: "asc" },
    select: { id: true, date: true, name: true },
  });
}

export function findAllDates() {
  return prisma.holiday.findMany({ select: { date: true } });
}

export function createMany(dates: Date[], name: string, createdById: number) {
  return prisma.holiday.createMany({
    data: dates.map((date) => ({ date, name, createdById })),
    skipDuplicates: true,
  });
}

export function findById(id: number) {
  return prisma.holiday.findUnique({ where: { id }, select: { id: true } });
}

export function deleteById(id: number) {
  return prisma.holiday.delete({ where: { id } });
}
