import { SERVICE_IDS, type ServiceId } from "@status-light/shared";
import type { Chaos } from "../chaos/chaos";
import { log } from "../log";
import type { Monitor } from "../monitor/prober";
import type { Services } from "../services";

export { DOWN_BEFORE_RESTART_MS, BOOT_MS, shouldRestart } from "@status-light/shared";
import { BOOT_MS, shouldRestart } from "@status-light/shared";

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
