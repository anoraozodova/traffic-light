import { BaseService } from "./base";
import { randInt } from "../util";

/** База данных: отвечает за 20–60 мс. */
export class DbService extends BaseService {
  private rows = 0;

  constructor(port: number) {
    super("db", port);
    this.route("GET", "/query", async () => ({
      status: 200,
      body: { ok: true, rows: this.rows, value: `rows=${this.rows}`, at: Date.now() },
    }));
    this.route("POST", "/insert", async () => {
      this.rows++;
      return { status: 200, body: { ok: true, id: this.rows } };
    });
  }

  protected baseLatency(): number {
    return randInt(20, 60);
  }
}
