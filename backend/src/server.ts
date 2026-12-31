import http from "http";
import { env } from "@/configs/env";
import app from "@/app";
import prisma from "@/shared/utils/prisma";
import { connectRedis, disconnectRedis } from "@/shared/utils/redis";
import { initSocket } from "@/socket";
import { startAuditOutboxWorker, stopAuditOutboxWorker } from "@/shared/audit";
import { closeClickhouse } from "@/shared/utils/clickhouse";
import {
  startTaskDeadlineWorker,
  stopTaskDeadlineWorker,
} from "@/modules/work/task-deadline.worker";
import {
  startTaskExtractionWorker,
  stopTaskExtractionWorker,
} from "@/modules/project/extraction/task-extraction.worker";

const startServer = async () => {
  try {
    await prisma.$connect();
    console.log("Database connected successfully");

    await connectRedis();
    startAuditOutboxWorker();
    startTaskDeadlineWorker();
    await startTaskExtractionWorker();

    const httpServer = http.createServer(app);

    await initSocket(httpServer);
    console.log("Socket.IO initialized");

    httpServer.listen(env.port, () => {
      console.log(`Server running at http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

const shutdown = async () => {
  await stopAuditOutboxWorker();
  await stopTaskDeadlineWorker();
  await stopTaskExtractionWorker();
  await closeClickhouse();
  await disconnectRedis();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
