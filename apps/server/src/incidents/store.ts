import type { Incident, IncidentsResponse } from "@status-light/shared";
import { log } from "../log";

export const MAX_INCIDENTS = 50;

/** Хранилище инцидентов: MongoDB или память — один интерфейс. */
export interface IncidentStore {
  readonly kind: "mongo" | "memory";
  save(incident: Incident): Promise<void>;
  list(limit: number): Promise<Incident[]>;
}

export class MemoryIncidentStore implements IncidentStore {
  readonly kind = "memory" as const;
  private items: Incident[] = [];

  async save(incident: Incident): Promise<void> {
    const copy = structuredClone(incident);
    const i = this.items.findIndex((x) => x._id === incident._id);
    if (i >= 0) this.items[i] = copy;
    else this.items.unshift(copy);
    this.items.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    if (this.items.length > MAX_INCIDENTS) this.items.length = MAX_INCIDENTS;
  }

  async list(limit: number): Promise<Incident[]> {
    return structuredClone(this.items.slice(0, limit));
  }
}

/** Документ в Mongo: даты храним как Date. */
interface IncidentDoc {
  _id: string;
  service: Incident["service"];
  cause: Incident["cause"];
  startedAt: Date;
  detectedAt?: Date;
  resolvedAt?: Date;
  worstStatus: Incident["worstStatus"];
  timeline: { at: Date; text: string }[];
}

const toDate = (s?: string) => (s ? new Date(s) : undefined);
const toIso = (d?: Date) => (d ? d.toISOString() : undefined);

function toDoc(i: Incident): IncidentDoc {
  const doc: IncidentDoc = {
    _id: i._id,
    service: i.service,
    cause: i.cause,
    startedAt: new Date(i.startedAt),
    worstStatus: i.worstStatus,
    timeline: i.timeline.map((t) => ({ at: new Date(t.at), text: t.text })),
  };
  if (i.detectedAt) doc.detectedAt = toDate(i.detectedAt);
  if (i.resolvedAt) doc.resolvedAt = toDate(i.resolvedAt);
  return doc;
}

function fromDoc(d: IncidentDoc): Incident {
  const i: Incident = {
    _id: d._id,
    service: d.service,
    cause: d.cause,
    startedAt: d.startedAt.toISOString(),
    worstStatus: d.worstStatus,
    timeline: d.timeline.map((t) => ({ at: t.at.toISOString(), text: t.text })),
  };
  if (d.detectedAt) i.detectedAt = toIso(d.detectedAt);
  if (d.resolvedAt) i.resolvedAt = toIso(d.resolvedAt);
  return i;
}

export async function createIncidentStore(uri: string | undefined): Promise<IncidentStore> {
  if (!uri) {
    log("info", "incidents: MONGODB_URI не задан — храню в памяти");
    return new MemoryIncidentStore();
  }
  try {
    const { MongoClient } = await import("mongodb");
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    const col = client.db().collection<IncidentDoc>("incidents");
    await col.createIndex({ startedAt: -1 });
    log("info", "incidents: подключён MongoDB");
    return {
      kind: "mongo",
      async save(incident) {
        await col.replaceOne({ _id: incident._id }, toDoc(incident), { upsert: true });
        const stale = await col.find({}, { projection: { _id: 1 } }).sort({ startedAt: -1 }).skip(MAX_INCIDENTS).toArray();
        if (stale.length) await col.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
      },
      async list(limit) {
        const docs = await col.find().sort({ startedAt: -1 }).limit(limit).toArray();
        return docs.map(fromDoc);
      },
    };
  } catch (e) {
    log("error", `incidents: MongoDB недоступен (${e instanceof Error ? e.message : e}) — храню в памяти`);
    return new MemoryIncidentStore();
  }
}

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** MTTD — от сбоя до обнаружения; MTTR — от обнаружения до восстановления. */
export function computeStats(incidents: readonly Incident[]): Omit<IncidentsResponse, "incidents"> {
  const ms = (a?: string, b?: string) => (a && b ? Date.parse(b) - Date.parse(a) : null);
  const ttd = incidents.map((i) => ms(i.startedAt, i.detectedAt)).filter((x): x is number => x !== null);
  const ttr = incidents.map((i) => ms(i.detectedAt, i.resolvedAt)).filter((x): x is number => x !== null);
  return { mttdMs: avg(ttd), mttrMs: avg(ttr) };
}
