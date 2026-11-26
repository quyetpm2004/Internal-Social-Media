import { createClient, type ClickHouseClient } from "@clickhouse/client";
import { env } from "@/configs/env";

let client: ClickHouseClient | null = null;

export const getClickhouse = (): ClickHouseClient => {
  if (!client) {
    client = createClient({
      url: env.clickhouseUrl,
      username: env.clickhouseUser,
      password: env.clickhousePassword,
      database: env.clickhouseDatabase,
    });
  }
  return client;
};

export const pingClickhouse = async (): Promise<boolean> => {
  try {
    const result = await getClickhouse().ping();
    return result.success;
  } catch {
    return false;
  }
};

export const closeClickhouse = async (): Promise<void> => {
  if (!client) return;
  await client.close();
  client = null;
};
