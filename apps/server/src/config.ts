const origins = (process.env.WEB_ORIGIN ?? "http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT ?? 8080),
  /** Разрешённые адреса фронта (через запятую). */
  webOrigins: origins,
  mongoUri: process.env.MONGODB_URI || undefined,
  /** Внутренние порты сервисов. */
  servicePorts: { api: 7101, db: 7102, queue: 7103, cache: 7104 },
} as const;
