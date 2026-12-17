import type { ServiceId } from "@status-light/shared";
import { config } from "../config";
import { ApiService } from "./api";
import { CacheService } from "./cache";
import { DbService } from "./db";
import { QueueService } from "./queue";
import type { BaseService } from "./base";

export interface Services {
  api: ApiService;
  db: DbService;
  queue: QueueService;
  cache: CacheService;
}

export function createServices(): Services {
  const p = config.servicePorts;
  return {
    api: new ApiService(p.api, p.db, p.cache),
    db: new DbService(p.db),
    queue: new QueueService(p.queue, p.db),
    cache: new CacheService(p.cache),
  };
}

export function serviceList(s: Services): BaseService[] {
  return [s.api, s.db, s.queue, s.cache];
}

export function getService(s: Services, id: ServiceId): BaseService {
  return s[id];
}
