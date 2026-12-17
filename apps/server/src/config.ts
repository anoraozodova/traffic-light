export const config = {
  port: Number(process.env.PORT ?? 8080),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:3000",
  mongoUri: process.env.MONGODB_URI || undefined,
  /** Внутренние порты сервисов. */
  servicePorts: { api: 7101, db: 7102, queue: 7103, cache: 7104 },
} as const;
