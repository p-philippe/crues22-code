import { SOIL_DRY, SOIL_LAYERS, SOIL_WET } from "./catalog";
import type { SoilLayerValue } from "./types";

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

/**
 * Valeurs par tranche de profondeur (0–1, 1–3, 3–9, 9–27, 27–81 cm) à l'heure
 * `idx`, et indice pondéré. Une tranche absente reste « non disponible » : pas
 * de valeur par défaut, et pas d'indice composite tant qu'il en manque une.
 */
export function soilAt(hourly: Record<string, unknown>, idx: number) {
  const layers: SoilLayerValue[] = SOIL_LAYERS.map(({ key, label }) => {
    const arr = hourly[key];
    const raw = Array.isArray(arr) ? arr[idx] : undefined;
    const theta = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
    return {
      key,
      label,
      theta,
      index: theta == null ? null : clamp01((theta - SOIL_DRY) / (SOIL_WET - SOIL_DRY)) * 100,
    };
  });
  const complete = layers.every((l) => l.index != null);
  const composite = complete
    ? Math.min(
        100,
        Math.max(
          0,
          layers.reduce((a, l, i) => a + (l.index ?? 0) * SOIL_LAYERS[i]!.weight, 0),
        ),
      )
    : null;
  const time = hourly.time;
  const at = Array.isArray(time) && typeof time[idx] === "string" ? (time[idx] as string) : null;
  return { layers, composite, at };
}
