import { ExternalLink, Video, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "@/components/ui/button";
import { WEBCAMS, WEBCAM_CENTER, WEBCAM_ZONES, WEBCAM_ZOOM } from "@/lib/crues/catalog";
import { activateOnKeys } from "@/lib/crues/keyboard";
import { useApp } from "@/lib/crues/store";
import { BASEMAP } from "./map-view";

const CAM_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 10l4.55-2.27A1 1 0 0 1 21 8.64v6.72a1 1 0 0 1-1.45.9L15 14"/><rect x="2" y="7" width="13" height="10" rx="2"/></svg>`;

export function WebcamsView() {
  const setWebcams = useApp((s) => s.setWebcams);
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const [zone, setZone] = useState("all");
  const [active, setActive] = useState<string | null>(null);
  const cams = useMemo(
    () => WEBCAMS.filter((c) => zone === "all" || c.zone === zone),
    [zone],
  );
  const current = WEBCAMS.find((c) => c.id === active) ?? null;

  useEffect(() => {
    let stop = false;
    void (async () => {
      const L = (await import("leaflet")).default;
      if (stop || !host.current || mapRef.current) return;
      const map = L.map(host.current, {
        zoomControl: false,
        attributionControl: true,
      }).setView(WEBCAM_CENTER, WEBCAM_ZOOM);
      L.control.zoom({ position: "bottomright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" }).addTo(map);
      L.tileLayer(BASEMAP.url, BASEMAP.options).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
    })();
    return () => {
      stop = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!ready || !layer) return;
    void import("leaflet").then((mod) => {
      const L = mod.default;
      layer.clearLayers();
      for (const cam of cams) {
        const on = active === cam.id;
        const size = on ? 34 : 28;
        const marker = L.marker([cam.lat, cam.lon], {
          icon: L.divIcon({
            className: "",
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            html: `<div class="webcam-pin${on ? " is-active" : ""}" style="width:${size}px;height:${size}px">${CAM_SVG}</div>`,
          }),
          zIndexOffset: on ? 800 : 0,
        });
        marker.bindTooltip(`<strong>${cam.name}</strong><br/>${cam.place}`, {
          direction: "top",
          opacity: 0.95,
        });
        marker.on("click", () => setActive(cam.id));
        marker.addTo(layer);
        activateOnKeys(marker.getElement(), `Webcam ${cam.name}, ${cam.place}`, () =>
          setActive(cam.id),
        );
      }
    });
  }, [ready, active, cams]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || zone === "all" || cams.length === 0) return;
    map.fitBounds(
      cams.map((c) => [c.lat, c.lon]),
      { paddingTopLeft: [28, 148], paddingBottomRight: [28, 36], maxZoom: 12, animate: false },
    );
  }, [ready, zone, cams]);

  useEffect(() => {
    if (!ready || !current || !mapRef.current) return;
    mapRef.current.panTo([current.lat, current.lon], { animate: true });
  }, [current, ready]);

  return (
    <div className="webcam-map relative isolate z-0 h-full w-full">
      <div ref={host} className="h-full w-full" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center text-sm text-muted">
          Chargement de la carte…
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2 md:max-w-lg">
        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setWebcams(false)}
          className="pointer-events-auto h-11 rounded-full bg-navy px-3.5 text-sm font-medium text-white shadow-[0_1px_4px_rgb(16_33_50_/_0.25)]"
        >
          ‹ Carte
        </button>
        <div className="pointer-events-auto w-fit rounded-full border border-border bg-surface px-3 py-1.5 text-sm text-fg shadow-[0_1px_4px_rgb(16_33_50_/_0.16)]">
          {cams.length} webcam{cams.length > 1 ? "s" : ""} · clic pour le lien
        </div>
        </div>
        <div className="pointer-events-auto flex flex-wrap gap-1.5">
          {WEBCAM_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => setZone(z.id)}
              className={twMerge(
                "h-11 rounded-full border px-3.5 text-sm shadow-[0_1px_4px_rgb(16_33_50_/_0.12)]",
                zone === z.id
                  ? "border-navy bg-navy text-white"
                  : "border-border bg-surface text-fg hover:bg-surface-2",
              )}
            >
              {z.label}
            </button>
          ))}
        </div>
      </div>
      {current && (
        <aside className="absolute inset-x-0 bottom-0 z-40 max-h-[78%] overflow-y-auto rounded-t-xl border border-border bg-surface shadow-[0_-8px_30px_rgb(16_33_50_/_0.22)] md:top-3 md:right-3 md:bottom-auto md:left-auto md:w-[400px] md:max-h-none md:rounded-xl">
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-fg">
                <Video className="size-4 shrink-0 text-accent" />
                <span className="text-lg font-semibold leading-tight">{current.name}</span>
              </div>
              <p className="mt-0.5 text-sm text-muted">{current.place}</p>
            </div>
            <Button variant="ghost" size="icon" aria-label="Fermer" onClick={() => setActive(null)}>
              <X className="size-4" />
            </Button>
          </div>
          <div className="space-y-3 px-4 py-4">
            <a
              href={current.href}
              rel="noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-navy text-sm font-medium text-white hover:bg-navy-2"
            >
              Voir la webcam <ExternalLink className="size-4" />
            </a>
            <p className="text-sm text-muted">S’ouvre sur le site qui la diffuse : {current.host}</p>
          </div>
        </aside>
      )}
    </div>
  );
}
