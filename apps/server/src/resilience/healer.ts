import { SERVICE_IDS, type ServiceId } from "@status-light/shared";
import type { Chaos } from "../chaos/chaos";
import { log } from "../log";
import type { Monitor } from "../monitor/prober";
import type { Services } from "../services";

export const DOWN_BEFORE_RESTART_MS = 15_000;
export const BOOT_MS = 3000;

/** Чистое правило: пора ли перезапускать сервис. */
export function shouldRestart(opts: {
  status: string;
  downForMs: number;
  booting: boolean;
  sinceLastRestartMs: number;
}): boolean {
  return (
    opts.status === "DOWN" &&
    opts.downForMs > DOWN_BEFORE_RESTART_MS &&
    !opts.booting &&
    // После перезапуска даём монитору время увидеть 3 здоровые проверки.
    opts.sinceLastRestartMs > DOWN_BEFORE_RESTART_MS
  );
}

/** Автовосстановление: сервис в DOWN дольше 15 с перезапускается (загрузка 3 с). */
export class Healer {
  private lastRestart = new Map<ServiceId, number>();
  private timer: NodeJS.Timeout | null = null;
  onRestart: (id: ServiceId) => void = () => {};

  constructor(
    private services: Services,
    private monitor: Monitor,
    private chaos: Chaos,
  ) {}

  start(): void {
    this.timer = setInterval(() => this.check(), 1000);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private check(): void {
    const now = Date.now();
    for (const id of SERVICE_IDS) {
      const ok = shouldRestart({
        status: this.monitor.status(id),
        downForMs: this.monitor.statusAge(id, now),
        booting: this.services[id].booting,
        sinceLastRestartMs: now - (this.lastRestart.get(id) ?? 0),
      });
      if (ok) void this.restart(id);
    }
  }

  async restart(id: ServiceId): Promise<void> {
    this.lastRestart.set(id, Date.now());
    log("warn", `healer: restarting ${id}`);
    this.chaos.clearTimer(id);
    this.onRestart(id);
    await this.services[id].restart(BOOT_MS);
  }
}
