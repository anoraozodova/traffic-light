"use client";
import { useCallback, useMemo, useState } from "react";
import { SERVICE_IDS, type ServiceId } from "@status-light/shared";
import type { LampVisual } from "@/components/scene/anim";
import { SceneLoader } from "@/components/scene/SceneLoader";
import { ChaosPanel } from "@/components/ui/ChaosPanel";
import { ConnectionOverlay } from "@/components/ui/ConnectionOverlay";
import { Header } from "@/components/ui/Header";
import { IncidentFeed } from "@/components/ui/IncidentFeed";
import { PosterText } from "@/components/ui/PosterText";
import { ServiceCard } from "@/components/ui/ServiceCard";
import { Toasts } from "@/components/ui/Toasts";
import { UnderTheHood } from "@/components/ui/UnderTheHood";
import { useIsMobile, useReducedMotion } from "@/lib/hooks";
import { useApp } from "@/lib/store";
import { useRealtime } from "@/lib/useRealtime";

export default function Page() {
  useRealtime();
  const snap = useApp((s) => s.snapshot);
  const conn = useApp((s) => s.conn);
  const jolts = useApp((s) => s.jolts);
  const reducedMotion = useReducedMotion();
  const mobile = useIsMobile();
  const [selected, setSelected] = useState<ServiceId | null>(null);
  const [hood, setHood] = useState(false);
  const closeHood = useCallback(() => setHood(false), []);

  const visuals = useMemo(() => {
    const out = {} as Record<ServiceId, LampVisual>;
    for (const id of SERVICE_IDS) {
      const s = snap?.services[id];
      out[id] = conn !== "open" || !s ? { status: "OFFLINE", booting: false } : { status: s.status, booting: s.booting };
    }
    return out;
  }, [snap, conn]);

  const cards = useMemo(
    () => Object.fromEntries(SERVICE_IDS.map((id) => [id, <ServiceCard key={id} id={id} state={snap?.services[id]} />])),
    [snap],
  );

  return (
    <main className={`app ${hood ? "is-hood" : ""} ${conn !== "open" ? "is-offline" : ""}`}>
      <div className="scene">
        <SceneLoader
          visuals={visuals}
          jolts={jolts}
          selected={selected}
          reducedMotion={reducedMotion}
          hood={hood}
          mobile={mobile}
          cards={cards}
          onSelect={(id) => setSelected(id)}
        />
      </div>
      <PosterText />
      <Header hood={hood} onHood={() => setHood((v) => !v)} />
      <IncidentFeed />
      <ChaosPanel selected={selected} onSelect={setSelected} />
      <UnderTheHood open={hood} onClose={closeHood} />
      <Toasts />
      <ConnectionOverlay />
    </main>
  );
}
