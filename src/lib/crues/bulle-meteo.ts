/**
 * Contenu de la bulle d'une ville sur la carte (couche Pluie) : la pastille
 * donne déjà le cumul du jour choisi ; la bulle ajoute le temps du moment
 * (température, pluie de l'heure, rafales), la pluie des 24 h à venir et les
 * prévisions des 5 jours (pluie, températures mini et maxi), lues dans le même
 * paquet Open-Meteo que l'onglet Météo.
 */
import type { MeteoPackItem } from "./types";

export type BulleJour = {
  date: string;
  /** Pluie du jour (mm) ; null = non fournie. */
  pluie: number | null;
  tmin: number | null;
  tmax: number | null;
  /** Jour affiché sur la carte (celui de la pastille). */
  choisi: boolean;
  aujourdhui: boolean;
};

export type BulleMeteo = {
  /** Heure de la valeur « maintenant » (Paris, AAAA-MM-JJTHH:MM) ; null = prévision trop ancienne. */
  heure: string | null;
  temperature: number | null;
  pluieHeure: number | null;
  rafales: number | null;
  /** Pluie prévue sur les 24 h à venir (mm) ; null = heure courante absente. */
  pluie24h: number | null;
  jours: BulleJour[];
};

const num = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : v);

/**
 * `nowIso` : heure de Paris (AAAA-MM-JJTHH:00), `today` : date de Paris,
 * `choisi` : jour de la pastille. Une prévision qui ne couvre plus l'heure
 * courante ne donne pas de « maintenant » plutôt qu'une valeur passée.
 */
export function bulleMeteo(item: MeteoPackItem, nowIso: string, today: string, choisi: string): BulleMeteo {
  const h = item.hourly;
  const n = h.time.findIndex((t) => t >= nowIso);
  // Heure courante seulement si elle est bien dans la prévision (pas une heure lointaine).
  const ok = n >= 0 && h.time[n]!.slice(0, 13) === nowIso.slice(0, 13);
  const pluie24 = ok
    ? h.precipitation.slice(n, n + 24).reduce<number>((a, x) => a + (num(x) ?? 0), 0)
    : null;
  const d = item.daily;
  const jours = d.time
    .map((date, i) => ({
      date,
      pluie: num(d.precipitation_sum[i]),
      tmin: num(d.temperature_2m_min[i]),
      tmax: num(d.temperature_2m_max[i]),
      choisi: date === choisi,
      aujourdhui: date === today,
    }))
    .filter((j) => j.date >= today)
    .slice(0, 5);
  return {
    heure: ok ? h.time[n]! : null,
    temperature: ok ? num(h.temperature_2m[n]) : null,
    pluieHeure: ok ? num(h.precipitation[n]) : null,
    rafales: ok ? num(h.wind_gusts_10m[n]) : null,
    pluie24h: pluie24,
    jours,
  };
}
