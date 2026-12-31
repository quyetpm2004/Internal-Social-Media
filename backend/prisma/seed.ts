import { seedDepartments } from "./seeds/department.seed";
import { seedPositions } from "./seeds/position.seed";
import { seedUsers } from "./seeds/user.seed";
import { seedGroups } from "./seeds/group.seed";
import { seedPosts } from "./seeds/post.seed";
import { seedChat } from "./seeds/chat.seed";
import { seedProjectTemplates } from "./seeds/project-template.seed";
import { seedProjects } from "./seeds/project.seed";

import prisma from "../src/shared/utils/prisma";

async function main() {
  console.log("🚀 Start seeding...");

  try {
    if (
      process.env.SEED_ONLY_WHEN_EMPTY === "true" &&
      (await prisma.project.count()) > 0
    ) {
      console.log("Database already has projects, skipping seed.");
      return;
    }

    // Thứ tự cực kỳ quan trọng do ràng buộc khóa ngoại (FK)
    await seedDepartments(prisma);
    await seedPositions(prisma);
    await seedUsers(prisma);
    await seedGroups(prisma);
    await seedPosts(prisma);
    await seedChat(prisma);
    await seedProjectTemplates(prisma);
    await seedProjects(prisma);

    console.log("✨ Seeding finished successfully.");
  } catch (error) {
    console.error("❌ Error during seeding:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
