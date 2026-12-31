import dotenv from "dotenv";

dotenv.config();

interface EnvConfig {
  port: number;
  accessTokenSecret: string;
  refreshTokenSecret: string;
  accessTokenExpiresIn: string;
  refreshTokenExpiresIn: string;
  redisUrl?: string;
  clickhouseUrl: string;
  clickhouseUser: string;
  clickhousePassword: string;
  clickhouseDatabase: string;
  auditWorkerEnabled: boolean;
  auditBatchSize: number;
  auditPollIntervalMs: number;
  auditMaxAttempts: number;
  auditRetentionDays: number;
  auditClickhouseRetentionDays: number;
  taskDeadlineWorkerEnabled: boolean;
  taskDeadlineNotifyHour: number;
  taskExtractionEnabled: boolean;
  taskExtractionModelUrl: string;
}

export const env: EnvConfig = {
  port: Number(process.env.PORT) || 8000,
  accessTokenSecret: process.env.ACCESS_TOKEN_SECRET as string,
  refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET as string,
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "15m",
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",
  redisUrl: process.env.REDIS_URL || undefined,
  clickhouseUrl: process.env.CLICKHOUSE_URL || "http://localhost:8123",
  clickhouseUser: process.env.CLICKHOUSE_USER || "app",
  clickhousePassword: process.env.CLICKHOUSE_PASSWORD || "app",
  clickhouseDatabase: process.env.CLICKHOUSE_DATABASE || "collabnet",
  auditWorkerEnabled: process.env.AUDIT_WORKER_ENABLED !== "false",
  auditBatchSize: Number(process.env.AUDIT_BATCH_SIZE) || 500,
  auditPollIntervalMs: Number(process.env.AUDIT_POLL_INTERVAL_MS) || 2000,
  auditMaxAttempts: Number(process.env.AUDIT_MAX_ATTEMPTS) || 5,
  auditRetentionDays: Number(process.env.AUDIT_RETENTION_DAYS) || 7,
  auditClickhouseRetentionDays:
    Number(process.env.AUDIT_CLICKHOUSE_RETENTION_DAYS) || 190,
  taskDeadlineWorkerEnabled:
    process.env.TASK_DEADLINE_WORKER_ENABLED !== "false",
  taskDeadlineNotifyHour: Number(process.env.TASK_DEADLINE_NOTIFY_HOUR) || 8,
  taskExtractionEnabled: Boolean(process.env.TASK_EXTRACTION_MODEL_URL),
  taskExtractionModelUrl: process.env.TASK_EXTRACTION_MODEL_URL || "",
};
