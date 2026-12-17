import type { Incident, IncidentsResponse } from "./types";

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** MTTD — от сбоя до обнаружения; MTTR — от обнаружения до восстановления. */
export function computeStats(incidents: readonly Incident[]): Omit<IncidentsResponse, "incidents"> {
  const ms = (a?: string, b?: string) => (a && b ? Date.parse(b) - Date.parse(a) : null);
  const ttd = incidents.map((i) => ms(i.startedAt, i.detectedAt)).filter((x): x is number => x !== null);
  const ttr = incidents.map((i) => ms(i.detectedAt, i.resolvedAt)).filter((x): x is number => x !== null);
  return { mttdMs: avg(ttd), mttrMs: avg(ttr) };
}
